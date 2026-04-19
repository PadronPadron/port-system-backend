import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PortResourceStatus,
  Prisma,
  ResourceAssignmentTargetType,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePortResourceDto } from './dto/create-port-resource.dto';
import { UpdatePortResourceDto } from './dto/update-port-resource.dto';
import { CreateResourceAssignmentDto } from './dto/create-resource-assignment.dto';
import { CreateResourceDowntimeDto } from './dto/create-resource-downtime.dto';

@Injectable()
export class ResourcesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreatePortResourceDto) {
    await this.ensurePort(dto.portId);

    try {
      return await this.prisma.portResource.create({
        data: {
          portId: dto.portId,
          code: dto.code.trim().toUpperCase(),
          name: dto.name,
          type: dto.type,
          isActive: dto.isActive ?? true,
          notes: dto.notes,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          `Resource with code "${dto.code}" already exists in this port`,
        );
      }

      throw error;
    }
  }

  async findAll(portId?: string, type?: string) {
    return this.prisma.portResource.findMany({
      where: {
        portId: portId || undefined,
        type: (type as any) || undefined,
      },
      include: {
        downtimes: {
          orderBy: {
            startedAt: 'desc',
          },
          take: 10,
        },
        assignments: {
          orderBy: {
            assignedFrom: 'desc',
          },
          take: 10,
        },
      },
      orderBy: [{ portId: 'asc' }, { code: 'asc' }],
    });
  }

  async update(id: string, dto: UpdatePortResourceDto) {
    await this.ensureResource(id);

    return this.prisma.portResource.update({
      where: { id },
      data: {
        name: dto.name ?? undefined,
        status: dto.status ?? undefined,
        isActive: dto.isActive ?? undefined,
        notes: dto.notes ?? undefined,
      },
    });
  }

  async createAssignment(dto: CreateResourceAssignmentDto) {
    const resource = await this.ensureResource(dto.resourceId);
    const assignedFrom = new Date(dto.assignedFrom);
    const assignedUntil = dto.assignedUntil ? new Date(dto.assignedUntil) : null;

    if (assignedUntil && assignedUntil <= assignedFrom) {
      throw new BadRequestException(
        'assignedUntil must be later than assignedFrom',
      );
    }

    await this.validateAssignmentTarget(resource.portId, dto);

    const overlap = await this.prisma.resourceAssignment.findFirst({
      where: {
        resourceId: dto.resourceId,
        assignedFrom: {
          lt: assignedUntil ?? new Date('9999-12-31T23:59:59.999Z'),
        },
        OR: [
          {
            assignedUntil: null,
          },
          {
            assignedUntil: {
              gt: assignedFrom,
            },
          },
        ],
      },
    });

    if (overlap) {
      throw new ConflictException(
        'Resource is already assigned for the requested time window',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const assignment = await tx.resourceAssignment.create({
        data: {
          portId: resource.portId,
          resourceId: dto.resourceId,
          targetType: dto.targetType,
          operationId: dto.operationId,
          truckVisitId: dto.truckVisitId,
          berthWindowId: dto.berthWindowId,
          assignedFrom,
          assignedUntil,
          note: dto.note,
        },
        include: {
          resource: true,
          operation: true,
          truckVisit: true,
          berthWindow: true,
        },
      });

      await tx.portResource.update({
        where: { id: dto.resourceId },
        data: {
          status: PortResourceStatus.ASSIGNED,
        },
      });

      return assignment;
    });
  }

  async createDowntime(dto: CreateResourceDowntimeDto) {
    const resource = await this.ensureResource(dto.resourceId);
    const startedAt = new Date(dto.startedAt);
    const endedAt = dto.endedAt ? new Date(dto.endedAt) : null;

    if (endedAt && endedAt <= startedAt) {
      throw new BadRequestException('endedAt must be later than startedAt');
    }

    const durationMinutes = endedAt
      ? Math.max(1, Math.round((endedAt.getTime() - startedAt.getTime()) / 60000))
      : null;

    return this.prisma.$transaction(async (tx) => {
      const downtime = await tx.resourceDowntime.create({
        data: {
          portId: resource.portId,
          resourceId: dto.resourceId,
          reason: dto.reason,
          startedAt,
          endedAt,
          durationMinutes,
          note: dto.note,
        },
        include: {
          resource: true,
        },
      });

      await tx.portResource.update({
        where: { id: dto.resourceId },
        data: {
          status: endedAt
            ? PortResourceStatus.AVAILABLE
            : PortResourceStatus.OUT_OF_SERVICE,
        },
      });

      return downtime;
    });
  }

  async listAssignments(portId?: string) {
    return this.prisma.resourceAssignment.findMany({
      where: {
        portId: portId || undefined,
      },
      include: {
        resource: true,
        operation: true,
        truckVisit: true,
        berthWindow: true,
      },
      orderBy: {
        assignedFrom: 'desc',
      },
    });
  }

  async listDowntimes(portId?: string) {
    return this.prisma.resourceDowntime.findMany({
      where: {
        portId: portId || undefined,
      },
      include: {
        resource: true,
      },
      orderBy: {
        startedAt: 'desc',
      },
    });
  }

  private async ensurePort(portId: string) {
    const port = await this.prisma.port.findUnique({
      where: { id: portId },
    });

    if (!port) {
      throw new NotFoundException(`Port with id "${portId}" not found`);
    }

    return port;
  }

  private async ensureResource(id: string) {
    const resource = await this.prisma.portResource.findUnique({
      where: { id },
    });

    if (!resource) {
      throw new NotFoundException(`Resource with id "${id}" not found`);
    }

    return resource;
  }

  private async validateAssignmentTarget(
    portId: string,
    dto: CreateResourceAssignmentDto,
  ) {
    const targetCount = [dto.operationId, dto.truckVisitId, dto.berthWindowId].filter(
      Boolean,
    ).length;

    if (targetCount !== 1) {
      throw new BadRequestException(
        'Exactly one assignment target must be provided',
      );
    }

    if (
      dto.targetType === ResourceAssignmentTargetType.OPERATION &&
      !dto.operationId
    ) {
      throw new BadRequestException('operationId is required for OPERATION target');
    }

    if (dto.operationId) {
      const operation = await this.prisma.operation.findUnique({
        where: { id: dto.operationId },
      });

      if (!operation || operation.portId !== portId) {
        throw new BadRequestException(
          'Operation does not belong to the same port as the resource',
        );
      }
    }

    if (dto.truckVisitId) {
      const truckVisit = await this.prisma.truckVisit.findUnique({
        where: { id: dto.truckVisitId },
      });

      if (!truckVisit || truckVisit.portId !== portId) {
        throw new BadRequestException(
          'Truck visit does not belong to the same port as the resource',
        );
      }
    }

    if (dto.berthWindowId) {
      const berthWindow = await this.prisma.berthWindow.findUnique({
        where: { id: dto.berthWindowId },
      });

      if (!berthWindow || berthWindow.portId !== portId) {
        throw new BadRequestException(
          'Berth window does not belong to the same port as the resource',
        );
      }
    }
  }
}
