import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, TruckVisitStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTruckVisitDto } from './dto/create-truck-visit.dto';
import { FindTruckVisitsDto } from './dto/find-truck-visits.dto';
import { AssignSlotDto } from './dto/assign-slot.dto';
import { CreateGateCheckpointEventDto } from './dto/create-gate-checkpoint-event.dto';
import { CreateWeighbridgeTicketDto } from './dto/create-weighbridge-ticket.dto';
import { CreateSealCheckDto } from './dto/create-seal-check.dto';
import { CreateVehicleInspectionDto } from './dto/create-vehicle-inspection.dto';

@Injectable()
export class TruckVisitsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateTruckVisitDto) {
    await this.ensureClientExists(dto.clientId);

    if (dto.cargoTypeId) {
      await this.ensureCargoTypeExists(dto.cargoTypeId);
    }

    let plannedArrival = dto.plannedArrival
      ? new Date(dto.plannedArrival)
      : undefined;

    if (dto.slotId) {
      const slot = await this.ensureTruckSlotAvailable(dto.slotId);

      if (!plannedArrival) {
        plannedArrival = slot.startAt;
      }
    }

    return this.prisma.truckVisit.create({
      data: {
        portId: dto.portId,
        clientId: dto.clientId,
        slotId: dto.slotId,
        cargoTypeId: dto.cargoTypeId,
        truckNumber: dto.truckNumber,
        trailerNumber: dto.trailerNumber,
        driverName: dto.driverName,
        driverDocument: dto.driverDocument,
        cargoDescription: dto.cargoDescription,
        referenceNumber: dto.referenceNumber,
        plannedArrival,
        note: dto.note,
        status: dto.slotId ? 'SCHEDULED' : 'REQUESTED',
      },
      include: {
        client: true,
        slot: true,
        cargoType: true,
      },
    });
  }

  async findAll(filters: FindTruckVisitsDto) {
    return this.prisma.truckVisit.findMany({
      where: {
        status: filters.status,
        clientId: filters.clientId,
        slotId: filters.slotId,
        truckNumber: filters.truckNumber
          ? {
              contains: filters.truckNumber,
              mode: 'insensitive',
            }
          : undefined,
      },
      include: {
        client: true,
        slot: true,
        cargoType: true,
      },
      orderBy: [
        {
          plannedArrival: 'asc',
        },
        {
          createdAt: 'desc',
        },
      ],
    });
  }

  async findOne(id: string) {
    return this.findOneOrThrow(id);
  }

  async assignSlot(id: string, dto: AssignSlotDto) {
    const visit = await this.findOneOrThrow(id);
    this.ensureStatusAllowed(
      visit.status,
      ['REQUESTED', 'APPROVED', 'SCHEDULED', 'ARRIVED'],
      'be assigned to a slot',
    );

    const slot = await this.ensureTruckSlotAvailable(dto.slotId, visit.id);
    const previousSlotId = visit.slotId;

    const updated = await this.prisma.truckVisit.update({
      where: { id },
      data: {
        slotId: slot.id,
        plannedArrival: visit.plannedArrival ?? slot.startAt,
        status: 'SCHEDULED',
      },
      include: {
        client: true,
        slot: true,
        cargoType: true,
      },
    });

    await this.prisma.slot.update({
      where: { id: slot.id },
      data: {
        status: 'RESERVED',
      },
    });

    if (previousSlotId && previousSlotId !== slot.id) {
      await this.releaseSlotIfUnused(previousSlotId);
    }

    return updated;
  }

  async unassignSlot(id: string) {
    const visit = await this.findOneOrThrow(id);
    this.ensureStatusAllowed(
      visit.status,
      ['REQUESTED', 'APPROVED', 'SCHEDULED'],
      'be unassigned from a slot',
    );

    if (!visit.slotId) {
      throw new BadRequestException('Truck visit has no assigned slot');
    }

    const previousSlotId = visit.slotId;

    const updated = await this.prisma.truckVisit.update({
      where: { id },
      data: {
        slotId: null,
        status: 'REQUESTED',
      },
      include: {
        client: true,
        slot: true,
        cargoType: true,
      },
    });

    await this.releaseSlotIfUnused(previousSlotId);

    return updated;
  }

  async markArrived(id: string) {
    const visit = await this.findOneOrThrow(id);
    this.ensureStatusAllowed(
      visit.status,
      ['SCHEDULED', 'REQUESTED', 'APPROVED', 'PRECHECK_PENDING'],
      'arrive',
    );

    return this.prisma.truckVisit.update({
      where: { id },
      data: {
        status: 'ARRIVED',
        arrivedAt: new Date(),
      },
      include: {
        client: true,
        slot: true,
        cargoType: true,
      },
    });
  }

  async markAtGate(id: string) {
    const visit = await this.findOneOrThrow(id);
    this.ensureStatusAllowed(visit.status, ['ARRIVED'], 'enter gate');

    return this.prisma.truckVisit.update({
      where: { id },
      data: {
        status: 'AT_GATE',
        gateEnteredAt: new Date(),
      },
      include: {
        client: true,
        slot: true,
        cargoType: true,
      },
    });
  }

  async startLoading(id: string) {
    const visit = await this.findOneOrThrow(id);
    this.ensureStatusAllowed(
      visit.status,
      ['AT_GATE', 'READY_FOR_LOADING', 'WEIGH_IN'],
      'start loading',
    );

    return this.prisma.truckVisit.update({
      where: { id },
      data: {
        status: 'LOADING',
        loadingStartedAt: new Date(),
      },
      include: {
        client: true,
        slot: true,
        cargoType: true,
      },
    });
  }

  async complete(id: string) {
    const visit = await this.findOneOrThrow(id);
    this.ensureStatusAllowed(
      visit.status,
      ['LOADING', 'AT_GATE', 'WEIGH_OUT'],
      'complete',
    );

    return this.prisma.truckVisit.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
      },
      include: {
        client: true,
        slot: true,
        cargoType: true,
      },
    });
  }

  async cancel(id: string) {
    const visit = await this.findOneOrThrow(id);
    this.ensureStatusAllowed(
      visit.status,
      ['REQUESTED', 'SCHEDULED', 'ARRIVED'],
      'cancel',
    );

    return this.prisma.truckVisit.update({
      where: { id },
      data: {
        status: 'CANCELLED',
      },
      include: {
        client: true,
        slot: true,
        cargoType: true,
      },
    });
  }

  async approve(id: string) {
    const visit = await this.findOneOrThrow(id);
    this.ensureStatusAllowed(visit.status, ['REQUESTED'], 'be approved');

    return this.prisma.truckVisit.update({
      where: { id },
      data: {
        status: visit.slotId ? 'SCHEDULED' : 'APPROVED',
      },
      include: {
        client: true,
        slot: true,
        cargoType: true,
      },
    });
  }

  async markPrecheckPending(id: string) {
    const visit = await this.findOneOrThrow(id);
    this.ensureStatusAllowed(
      visit.status,
      ['APPROVED', 'SCHEDULED'],
      'move to precheck pending',
    );

    return this.prisma.truckVisit.update({
      where: { id },
      data: {
        status: 'PRECHECK_PENDING',
      },
      include: {
        client: true,
        slot: true,
        cargoType: true,
      },
    });
  }

  async runSecurityCheck(id: string, dto: CreateVehicleInspectionDto) {
    const visit = await this.findOneOrThrow(id);
    this.ensureStatusAllowed(
      visit.status,
      ['AT_GATE', 'PRECHECK_PENDING', 'ARRIVED'],
      'run security check',
    );

    return this.prisma.$transaction(async (tx) => {
      const inspection = await tx.vehicleInspection.create({
        data: {
          portId: visit.portId,
          truckVisitId: id,
          inspectionType: dto.inspectionType,
          status: dto.status,
          driverDocsValid: dto.driverDocsValid,
          securityCheckPassed: dto.securityCheckPassed,
          note: dto.note,
        },
      });

      await tx.gateCheckpointEvent.create({
        data: {
          portId: visit.portId,
          truckVisitId: id,
          checkpointType: 'SECURITY_CHECK',
          result:
            dto.status === 'PASSED'
              ? 'PASSED'
              : dto.status === 'FAILED'
                ? 'FAILED'
                : 'HOLD',
          note: dto.note,
        },
      });

      const updatedVisit = await tx.truckVisit.update({
        where: { id },
        data: {
          status: dto.status === 'PASSED' ? 'SECURITY_CHECK' : 'REJECTED',
        },
        include: {
          client: true,
          slot: true,
          cargoType: true,
        },
      });

      return {
        inspection,
        visit: updatedVisit,
      };
    });
  }

  async createGateCheckpointEvent(id: string, dto: CreateGateCheckpointEventDto) {
    const visit = await this.findOneOrThrow(id);

    const event = await this.prisma.gateCheckpointEvent.create({
      data: {
        portId: visit.portId,
        truckVisitId: id,
        checkpointType: dto.checkpointType,
        result: dto.result,
        gateLane: dto.gateLane,
        note: dto.note,
      },
    });

    let nextStatus: TruckVisitStatus | null = null;

    if (dto.checkpointType === 'ARRIVAL' && dto.result === 'PASSED') {
      nextStatus = 'ARRIVED';
    } else if (dto.checkpointType === 'GATE_IN' && dto.result === 'PASSED') {
      nextStatus = 'AT_GATE';
    } else if (dto.checkpointType === 'DOCUMENT_CHECK' && dto.result === 'PASSED') {
      nextStatus = 'PRECHECK_PENDING';
    } else if (dto.result === 'FAILED') {
      nextStatus = 'REJECTED';
    }

    const updatedVisit = nextStatus
      ? await this.prisma.truckVisit.update({
          where: { id },
          data: {
            status: nextStatus,
            gateEnteredAt:
              dto.checkpointType === 'GATE_IN' && dto.result === 'PASSED'
                ? new Date()
                : visit.gateEnteredAt,
            arrivedAt:
              dto.checkpointType === 'ARRIVAL' && dto.result === 'PASSED'
                ? new Date()
                : visit.arrivedAt,
          },
          include: {
            client: true,
            slot: true,
            cargoType: true,
          },
        })
      : visit;

    return {
      event,
      visit: updatedVisit,
    };
  }

  async createWeighbridgeTicket(id: string, dto: CreateWeighbridgeTicketDto) {
    const visit = await this.findOneOrThrow(id);

    const ticket = await this.prisma.weighbridgeTicket.create({
      data: {
        portId: visit.portId,
        truckVisitId: id,
        ticketNumber: dto.ticketNumber,
        stage: dto.stage,
        tareWeight: dto.tareWeight ? new Prisma.Decimal(dto.tareWeight) : undefined,
        grossWeight: dto.grossWeight ? new Prisma.Decimal(dto.grossWeight) : undefined,
        netWeight: dto.netWeight ? new Prisma.Decimal(dto.netWeight) : undefined,
        note: dto.note,
      },
    });

    const status = dto.stage === 'WEIGH_IN' ? 'WEIGH_IN' : 'WEIGH_OUT';

    const updatedVisit = await this.prisma.truckVisit.update({
      where: { id },
      data: {
        status,
      },
      include: {
        client: true,
        slot: true,
        cargoType: true,
      },
    });

    return {
      ticket,
      visit: updatedVisit,
    };
  }

  async markReadyForLoading(id: string) {
    const visit = await this.findOneOrThrow(id);
    this.ensureStatusAllowed(
      visit.status,
      ['WEIGH_IN', 'SECURITY_CHECK', 'AT_GATE'],
      'be ready for loading',
    );

    return this.prisma.truckVisit.update({
      where: { id },
      data: {
        status: 'READY_FOR_LOADING',
      },
      include: {
        client: true,
        slot: true,
        cargoType: true,
      },
    });
  }

  async createSealCheck(id: string, dto: CreateSealCheckDto) {
    const visit = await this.findOneOrThrow(id);

    const sealCheck = await this.prisma.sealCheck.create({
      data: {
        portId: visit.portId,
        truckVisitId: id,
        sealNumber: dto.sealNumber,
        status: dto.status,
        note: dto.note,
      },
    });

    if (dto.status === 'FAILED') {
      await this.prisma.truckVisit.update({
        where: { id },
        data: {
          status: 'REJECTED',
        },
      });
    }

    return sealCheck;
  }

  async listGateEvents(id: string) {
    await this.findOneOrThrow(id);

    return this.prisma.gateCheckpointEvent.findMany({
      where: {
        truckVisitId: id,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async listWeighbridgeTickets(id: string) {
    await this.findOneOrThrow(id);

    return this.prisma.weighbridgeTicket.findMany({
      where: {
        truckVisitId: id,
      },
      orderBy: {
        weighedAt: 'desc',
      },
    });
  }

  async listSealChecks(id: string) {
    await this.findOneOrThrow(id);

    return this.prisma.sealCheck.findMany({
      where: {
        truckVisitId: id,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async listVehicleInspections(id: string) {
    await this.findOneOrThrow(id);

    return this.prisma.vehicleInspection.findMany({
      where: {
        truckVisitId: id,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  private async findOneOrThrow(id: string) {
    const visit = await this.prisma.truckVisit.findUnique({
      where: { id },
      include: {
        client: true,
        slot: true,
        cargoType: true,
      },
    });

    if (!visit) {
      throw new NotFoundException(`Truck visit with id "${id}" not found`);
    }

    return visit;
  }

  private async ensureClientExists(clientId: string) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
    });

    if (!client) {
      throw new NotFoundException(`Client with id "${clientId}" not found`);
    }
  }

  private async ensureCargoTypeExists(cargoTypeId: string) {
    const cargoType = await this.prisma.cargoType.findUnique({
      where: { id: cargoTypeId },
    });

    if (!cargoType) {
      throw new NotFoundException(`Cargo type with id "${cargoTypeId}" not found`);
    }
  }

  private async ensureTruckSlotAvailable(slotId: string, currentVisitId?: string) {
    const slot = await this.prisma.slot.findUnique({
      where: { id: slotId },
      include: {
        truckVisits: {
          where: {
            status: {
              notIn: ['COMPLETED', 'CANCELLED'],
            },
          },
        },
      },
    });

    if (!slot) {
      throw new NotFoundException(`Slot with id "${slotId}" not found`);
    }

    if (slot.slotType !== 'TRUCK') {
      throw new BadRequestException('Truck visit can only use a TRUCK slot');
    }

    if (slot.status !== 'AVAILABLE' && slot.status !== 'RESERVED') {
      throw new BadRequestException(
        `Truck visit cannot use slot with status "${slot.status}"`,
      );
    }

    const occupiedByAnotherVisit = slot.truckVisits.some(
      (truckVisit) => truckVisit.id !== currentVisitId,
    );

    if (occupiedByAnotherVisit) {
      throw new BadRequestException('Slot is already assigned to another truck visit');
    }

    return slot;
  }

  private async releaseSlotIfUnused(slotId: string) {
    const remainingVisits = await this.prisma.truckVisit.count({
      where: {
        slotId,
        status: {
          notIn: ['COMPLETED', 'CANCELLED'],
        },
      },
    });

    if (remainingVisits === 0) {
      await this.prisma.slot.update({
        where: { id: slotId },
        data: {
          status: 'AVAILABLE',
        },
      });
    }
  }

  private ensureStatusAllowed(
    currentStatus: TruckVisitStatus,
    allowed: TruckVisitStatus[],
    action: string,
  ) {
    if (!allowed.includes(currentStatus)) {
      throw new BadRequestException(
        `Truck visit cannot ${action} from status "${currentStatus}"`,
      );
    }
  }
}
