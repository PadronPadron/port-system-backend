import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateVesselUnitDto } from './dto/create-vessel-unit.dto';
import { CreateConvoyDto } from './dto/create-convoy.dto';
import { AddConvoyMemberDto } from './dto/add-convoy-member.dto';

@Injectable()
export class ConvoysService {
  constructor(private readonly prisma: PrismaService) {}

  async createVesselUnit(dto: CreateVesselUnitDto) {
    await this.ensurePortExists(dto.portId);

    if (dto.vesselTypeId) {
      await this.ensureVesselTypeExists(dto.vesselTypeId);
    }

    try {
      return await this.prisma.vesselUnit.create({
        data: {
          portId: dto.portId,
          vesselTypeId: dto.vesselTypeId,
          unitType: dto.unitType ?? 'BARGE',
          code: dto.code.trim().toUpperCase(),
          name: dto.name,
          registrationNumber: dto.registrationNumber,
          draftMeters: dto.draftMeters ? new Prisma.Decimal(dto.draftMeters) : undefined,
          hazardousCargo: dto.hazardousCargo ?? false,
          notes: dto.notes,
        },
        include: {
          vesselType: true,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(`Vessel unit with code "${dto.code}" already exists in this port`);
      }

      throw error;
    }
  }

  async findVesselUnits(portId?: string) {
    return this.prisma.vesselUnit.findMany({
      where: {
        portId: portId || undefined,
      },
      include: {
        vesselType: true,
        convoyMemberships: {
          include: {
            convoy: true,
          },
        },
      },
      orderBy: [{ portId: 'asc' }, { code: 'asc' }],
    });
  }

  async createConvoy(dto: CreateConvoyDto) {
    await this.ensurePortExists(dto.portId);

    try {
      return await this.prisma.convoy.create({
        data: {
          portId: dto.portId,
          code: dto.code.trim().toUpperCase(),
          name: dto.name,
          eta: dto.eta ? new Date(dto.eta) : undefined,
          note: dto.note,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(`Convoy with code "${dto.code}" already exists in this port`);
      }

      throw error;
    }
  }

  async findConvoys(portId?: string) {
    return this.prisma.convoy.findMany({
      where: {
        portId: portId || undefined,
      },
      include: {
        members: {
          include: {
            vesselUnit: {
              include: {
                vesselType: true,
              },
            },
          },
          orderBy: {
            position: 'asc',
          },
        },
        operations: true,
      },
      orderBy: [{ portId: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async addMember(convoyId: string, dto: AddConvoyMemberDto) {
    const convoy = await this.prisma.convoy.findUnique({
      where: { id: convoyId },
    });

    if (!convoy) {
      throw new NotFoundException(`Convoy with id "${convoyId}" not found`);
    }

    const vesselUnit = await this.prisma.vesselUnit.findUnique({
      where: { id: dto.vesselUnitId },
    });

    if (!vesselUnit || vesselUnit.portId !== convoy.portId) {
      throw new NotFoundException(`Vessel unit with id "${dto.vesselUnitId}" not found in convoy port`);
    }

    return this.prisma.convoyMember.create({
      data: {
        convoyId,
        vesselUnitId: dto.vesselUnitId,
        position: dto.position,
        role: dto.role,
      },
      include: {
        vesselUnit: {
          include: {
            vesselType: true,
          },
        },
      },
    });
  }

  private async ensurePortExists(portId: string) {
    const port = await this.prisma.port.findUnique({
      where: { id: portId },
    });

    if (!port) {
      throw new NotFoundException(`Port with id "${portId}" not found`);
    }
  }

  private async ensureVesselTypeExists(vesselTypeId: string) {
    const vesselType = await this.prisma.vesselType.findUnique({
      where: { id: vesselTypeId },
    });

    if (!vesselType) {
      throw new NotFoundException(`VesselType with id "${vesselTypeId}" not found`);
    }
  }
}
