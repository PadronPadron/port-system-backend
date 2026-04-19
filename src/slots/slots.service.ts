import { BadRequestException, Injectable } from '@nestjs/common';
import { SlotType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SlotsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: {
    portId: string;
    resource: string;
    slotType: SlotType;
    startAt: Date;
    endAt: Date;
  }) {
    if (data.endAt <= data.startAt) {
      throw new BadRequestException('endAt must be later than startAt');
    }

    const overlappingSlot = await this.prisma.slot.findFirst({
      where: {
        portId: data.portId,
        resource: data.resource,
        slotType: data.slotType,
        status: {
          not: 'BLOCKED',
        },
        AND: [
          {
            startAt: {
              lt: data.endAt,
            },
          },
          {
            endAt: {
              gt: data.startAt,
            },
          },
        ],
      },
    });

    if (overlappingSlot) {
      throw new BadRequestException(
        'Slot overlaps with an existing slot for the same resource',
      );
    }

    return this.prisma.slot.create({
      data,
    });
  }

  async findAll(status?: string, slotType?: string) {
    return this.prisma.slot.findMany({
      where: {
        status: status as any,
        slotType: slotType as SlotType | undefined,
      },
      orderBy: {
        startAt: 'asc',
      },
      include: {
        operations: true,
      },
    });
  }

  async findAvailable(resource?: string, slotType?: SlotType, date?: string) {
    let startOfDay: Date | undefined;
    let endOfDay: Date | undefined;

    if (date) {
      startOfDay = new Date(`${date}T00:00:00.000Z`);
      endOfDay = new Date(`${date}T23:59:59.999Z`);

      if (
        Number.isNaN(startOfDay.getTime()) ||
        Number.isNaN(endOfDay.getTime())
      ) {
        throw new BadRequestException(
          'date must be in YYYY-MM-DD format',
        );
      }
    }

    return this.prisma.slot.findMany({
      where: {
        status: 'AVAILABLE',
        resource: resource || undefined,
        slotType: slotType ?? undefined,
        startAt: startOfDay
          ? {
              gte: startOfDay,
              lte: endOfDay,
            }
          : undefined,
      },
      orderBy: {
        startAt: 'asc',
      },
      include: {
        operations: true,
      },
    });
  }
}
