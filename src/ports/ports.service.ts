import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePortDto } from './dto/create-port.dto';
import { UpdatePortDto } from './dto/update-port.dto';

@Injectable()
export class PortsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreatePortDto) {
    try {
      return await this.prisma.port.create({
        data: {
          code: dto.code.trim().toUpperCase(),
          name: dto.name,
          country: dto.country,
          city: dto.city,
          timezone: dto.timezone,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(`Port with code "${dto.code}" already exists`);
      }

      throw error;
    }
  }

  async findAll() {
    return this.prisma.port.findMany({
      where: {
        isActive: true,
      },
      orderBy: {
        name: 'asc',
      },
    });
  }

  async findOne(id: string) {
    const port = await this.prisma.port.findUnique({
      where: { id },
    });

    if (!port) {
      throw new NotFoundException(`Port with id "${id}" not found`);
    }

    return port;
  }

  async update(id: string, dto: UpdatePortDto) {
    await this.findOne(id);

    return this.prisma.port.update({
      where: { id },
      data: {
        name: dto.name ?? undefined,
        country: dto.country ?? undefined,
        city: dto.city ?? undefined,
        timezone: dto.timezone ?? undefined,
        isActive: dto.isActive ?? undefined,
      },
    });
  }

  async setActiveState(id: string, isActive: boolean) {
    await this.findOne(id);

    return this.prisma.port.update({
      where: { id },
      data: { isActive },
    });
  }

  async getSummary(id: string) {
    await this.findOne(id);

    const [
      activeStaffCount,
      companyCount,
      operationCount,
      activeOperationCount,
      truckVisitCount,
      pendingDocumentsCount,
      availableSlotsCount,
      reservedSlotsCount,
      berthCount,
      activeBerthWindowCount,
      resourceCount,
      unavailableResourceCount,
      activeQueueEntriesCount,
      openAlertsCount,
    ] = await Promise.all([
      this.prisma.portUser.count({
        where: { portId: id, isActive: true },
      }),
      this.prisma.companyPortAccess.count({
        where: {
          portId: id,
          isActive: true,
          status: 'ACTIVE',
        },
      }),
      this.prisma.operation.count({
        where: { portId: id },
      }),
      this.prisma.operation.count({
        where: {
          portId: id,
          status: {
            in: ['PLANNED', 'WAITING_ARRIVAL', 'ARRIVED_AT_ROADS', 'READY_FOR_BERTH', 'QUEUED', 'BERTH_ASSIGNED', 'AT_BERTH', 'READY_TO_START', 'IN_PROGRESS', 'PAUSED'],
          },
        },
      }),
      this.prisma.truckVisit.count({
        where: { portId: id },
      }),
      this.prisma.operationDocument.count({
        where: {
          operation: {
            portId: id,
          },
          status: {
            in: ['NOT_UPLOADED', 'UPLOADED', 'UNDER_REVIEW', 'REJECTED', 'EXPIRED'],
          },
        },
      }),
      this.prisma.slot.count({
        where: {
          portId: id,
          status: 'AVAILABLE',
        },
      }),
      this.prisma.slot.count({
        where: {
          portId: id,
          status: {
            in: ['RESERVED', 'IN_USE', 'BLOCKED'],
          },
        },
      }),
      this.prisma.berth.count({
        where: {
          portId: id,
          isActive: true,
        },
      }),
      this.prisma.berthWindow.count({
        where: {
          portId: id,
          endAt: {
            gte: new Date(),
          },
        },
      }),
      this.prisma.portResource.count({
        where: {
          portId: id,
          isActive: true,
        },
      }),
      this.prisma.portResource.count({
        where: {
          portId: id,
          status: {
            in: ['ASSIGNED', 'BLOCKED', 'OUT_OF_SERVICE'],
          },
        },
      }),
      this.prisma.queueEntry.count({
        where: {
          portId: id,
          status: {
            in: ['ACTIVE', 'FROZEN'],
          },
        },
      }),
      this.prisma.alert.count({
        where: {
          portId: id,
          resolvedAt: null,
        },
      }),
    ]);

    return {
      portId: id,
      activeStaffCount,
      companyCount,
      operationCount,
      activeOperationCount,
      truckVisitCount,
      pendingDocumentsCount,
      availableSlotsCount,
      reservedSlotsCount,
      berthCount,
      activeBerthWindowCount,
      resourceCount,
      unavailableResourceCount,
      activeQueueEntriesCount,
      openAlertsCount,
    };
  }
}
