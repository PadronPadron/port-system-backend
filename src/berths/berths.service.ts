import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BerthStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBerthDto } from './dto/create-berth.dto';
import { UpdateBerthDto } from './dto/update-berth.dto';
import { CreateBerthWindowDto } from './dto/create-berth-window.dto';

@Injectable()
export class BerthsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateBerthDto) {
    await this.ensurePort(dto.portId);

    try {
      return await this.prisma.berth.create({
        data: {
          portId: dto.portId,
          code: dto.code.trim().toUpperCase(),
          name: dto.name,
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
          `Berth with code "${dto.code}" already exists in this port`,
        );
      }

      throw error;
    }
  }

  async findAll(portId?: string) {
    return this.prisma.berth.findMany({
      where: {
        portId: portId || undefined,
      },
      include: {
        windows: {
          orderBy: {
            startAt: 'asc',
          },
          take: 10,
        },
        operations: {
          orderBy: {
            updatedAt: 'desc',
          },
          take: 10,
        },
      },
      orderBy: [{ portId: 'asc' }, { code: 'asc' }],
    });
  }

  async findOne(id: string) {
    const berth = await this.prisma.berth.findUnique({
      where: { id },
      include: {
        windows: {
          orderBy: {
            startAt: 'asc',
          },
        },
        operations: {
          orderBy: {
            updatedAt: 'desc',
          },
        },
      },
    });

    if (!berth) {
      throw new NotFoundException(`Berth with id "${id}" not found`);
    }

    return berth;
  }

  async update(id: string, dto: UpdateBerthDto) {
    await this.findOne(id);

    return this.prisma.berth.update({
      where: { id },
      data: {
        name: dto.name ?? undefined,
        isActive: dto.isActive ?? undefined,
        notes: dto.notes ?? undefined,
      },
    });
  }

  async createWindow(dto: CreateBerthWindowDto) {
    const berth = await this.prisma.berth.findUnique({
      where: { id: dto.berthId },
    });

    if (!berth) {
      throw new NotFoundException(`Berth with id "${dto.berthId}" not found`);
    }

    const startAt = new Date(dto.startAt);
    const endAt = new Date(dto.endAt);

    if (endAt <= startAt) {
      throw new BadRequestException('endAt must be later than startAt');
    }

    if (dto.operationId) {
      const operation = await this.prisma.operation.findUnique({
        where: { id: dto.operationId },
      });

      if (!operation || operation.portId !== berth.portId) {
        throw new BadRequestException(
          'Operation does not belong to the same port as the berth',
        );
      }
    }

    if (dto.slotId) {
      const slot = await this.prisma.slot.findUnique({
        where: { id: dto.slotId },
      });

      if (!slot || slot.portId !== berth.portId) {
        throw new BadRequestException(
          'Slot does not belong to the same port as the berth',
        );
      }
    }

    const overlap = await this.prisma.berthWindow.findFirst({
      where: {
        berthId: dto.berthId,
        OR: [
          {
            startAt: {
              lt: endAt,
            },
            endAt: {
              gt: startAt,
            },
          },
        ],
      },
    });

    if (overlap) {
      throw new ConflictException(
        'Berth window overlaps with an existing berth booking',
      );
    }

    return this.prisma.berthWindow.create({
      data: {
        portId: berth.portId,
        berthId: dto.berthId,
        operationId: dto.operationId,
        slotId: dto.slotId,
        startAt,
        endAt,
        notes: dto.notes,
        status: BerthStatus.RESERVED,
      },
      include: {
        berth: true,
        operation: true,
        slot: true,
      },
    });
  }

  async findWindows(portId?: string, berthId?: string) {
    return this.prisma.berthWindow.findMany({
      where: {
        portId: portId || undefined,
        berthId: berthId || undefined,
      },
      include: {
        berth: true,
        operation: true,
        slot: true,
      },
      orderBy: {
        startAt: 'asc',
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
}
