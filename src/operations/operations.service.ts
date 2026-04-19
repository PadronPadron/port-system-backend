import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  OperationStatus,
  SlotType,
  TransportType,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { resolveOperationStatus } from './operation-status.util';
import { CreateOperationDto } from './dto/create-operation.dto';
import { UpdateOperationDto } from './dto/update-operation.dto';
import { WebhookDispatcherService } from '../webhooks/webhook-dispatcher.service';
import { WebhookEvent } from '@prisma/client';
import { HoldOperationDto } from './dto/hold-operation.dto';
import { CreateOperationDelayDto } from './dto/create-operation-delay.dto';
import { CreateOperationEventDto } from './dto/create-operation-event.dto';

@Injectable()
export class OperationsService {
  constructor(
  private readonly prisma: PrismaService,
  private readonly auditService: AuditService,
  private readonly webhookDispatcher: WebhookDispatcherService,
) {}

  private readonly activeOperationStatuses: OperationStatus[] = [
    'DRAFT',
    'PLANNED',
    'WAITING_ARRIVAL',
    'ARRIVED_AT_ROADS',
    'READY_FOR_BERTH',
    'QUEUED',
    'BERTH_ASSIGNED',
    'AT_BERTH',
    'READY_TO_START',
    'IN_PROGRESS',
    'PAUSED',
  ];

  private readonly notTerminalOperationStatuses: OperationStatus[] = [
    ...this.activeOperationStatuses,
    'COMPLETED',
  ];

  private getNextReadyStatus(operation: {
    arrivalStatus: 'NOT_ARRIVED' | 'ARRIVED';
    cargoStatus: 'PENDING' | 'READY';
    documentsStatus: 'PENDING' | 'READY';
    berthId?: string | null;
    slotId?: string | null;
    status?: OperationStatus;
  }) {
    return resolveOperationStatus({
      arrivalStatus: operation.arrivalStatus,
      cargoStatus: operation.cargoStatus,
      documentsStatus: operation.documentsStatus,
      hasAssignedBerthOrSlot: Boolean(operation.berthId || operation.slotId),
      currentStatus: operation.status,
    });
  }

  async assignSlot(operationId: string, slotId: string) {
    const operation = await this.findOneOrThrow(operationId);

    if (operation.status === 'IN_PROGRESS' || operation.status === 'COMPLETED') {
      throw new BadRequestException(
        `Cannot assign slot when operation status is "${operation.status}"`,
      );
    }

    const slot = await this.prisma.slot.findUnique({
      where: { id: slotId },
      include: {
        operations: {
          where: {
            status: {
              in: this.activeOperationStatuses,
            },
          },
        },
      },
    });

    if (!slot) {
      throw new NotFoundException(`Slot with id "${slotId}" not found`);
    }

    if (slot.status !== 'AVAILABLE' && slot.status !== 'RESERVED') {
      throw new BadRequestException(
        `Slot cannot be assigned from status "${slot.status}"`,
      );
    }

    const expectedSlotType =
      operation.transportType === 'TRUCK' ? SlotType.TRUCK : SlotType.BARGE;

    if (slot.slotType !== expectedSlotType) {
      throw new BadRequestException(
        `Operation transport type "${operation.transportType}" requires a "${expectedSlotType}" slot`,
      );
    }

    const occupiedByAnotherOperation = slot.operations.some(
      (item) => item.id !== operationId,
    );

    if (occupiedByAnotherOperation) {
      throw new BadRequestException(
        'Slot is already assigned to another operation',
      );
    }

    const previousSlotId = operation.slotId;

    const updated = await this.prisma.operation.update({
      where: { id: operationId },
      data: {
        slotId,
        plannedStart: slot.startAt,
        plannedEnd: slot.endAt,
        status:
          operation.transportType === 'BARGE'
            ? 'BERTH_ASSIGNED'
            : this.getNextReadyStatus({
                ...operation,
                slotId,
              }),
      },
      include: {
        documents: {
          include: {
            documentType: true,
          },
        },
        cargoItems: {
          include: {
            cargoType: true,
          },
        },
        client: true,
        vesselType: true,
      },
    });

    await this.prisma.slot.update({
      where: { id: slotId },
      data: {
        status: 'RESERVED',
      },
    });

    if (previousSlotId && previousSlotId !== slotId) {
      const remainingOperationsOnPreviousSlot = await this.prisma.operation.count({
        where: {
          slotId: previousSlotId,
          status: {
            in: this.activeOperationStatuses,
          },
        },
      });

      if (remainingOperationsOnPreviousSlot === 0) {
        await this.prisma.slot.update({
          where: { id: previousSlotId },
          data: {
            status: 'AVAILABLE',
          },
        });
      }
    }

    await this.auditService.logOperationEvent({
      operationId: updated.id,
      action: 'OPERATION_UPDATED',
      message: 'Slot assigned to operation',
      metadata: {
        previousSlotId: previousSlotId ?? null,
        slotId: slot.id,
        resource: slot.resource,
        startAt: slot.startAt.toISOString(),
        endAt: slot.endAt.toISOString(),
      },
    });

    return updated;
  }

  async unassignSlot(operationId: string) {
    const operation = await this.findOneOrThrow(operationId);

    if (operation.status === 'IN_PROGRESS' || operation.status === 'COMPLETED') {
      throw new BadRequestException(
        `Cannot unassign slot when operation status is "${operation.status}"`,
      );
    }

    if (!operation.slotId) {
      throw new BadRequestException('Operation has no assigned slot');
    }

    const previousSlotId = operation.slotId;

    const updated = await this.prisma.operation.update({
      where: { id: operationId },
      data: {
        slotId: null,
        plannedStart: null,
        plannedEnd: null,
        status: this.getNextReadyStatus({
          ...operation,
          slotId: null,
        }),
      },
      include: {
        documents: {
          include: {
            documentType: true,
          },
        },
        cargoItems: {
          include: {
            cargoType: true,
          },
        },
        client: true,
        vesselType: true,
      },
    });

    const remainingOperations = await this.prisma.operation.count({
      where: {
        slotId: previousSlotId,
        status: {
          in: this.activeOperationStatuses,
        },
      },
    });

    if (remainingOperations === 0) {
      await this.prisma.slot.update({
        where: { id: previousSlotId },
        data: {
          status: 'AVAILABLE',
        },
      });
    }

    await this.auditService.logOperationEvent({
      operationId: updated.id,
      action: 'OPERATION_UPDATED',
      message: 'Slot unassigned from operation',
      metadata: {
        previousSlotId,
      },
    });

    return updated;
  }

  async create(createOperationDto: CreateOperationDto) {
    this.ensurePlanningWindow(
      createOperationDto.plannedStart,
      createOperationDto.plannedEnd,
    );

    const operation = await this.prisma.operation.create({
      data: {
        portId: createOperationDto.portId,
        convoyId: createOperationDto.convoyId,
        leadVesselUnitId: createOperationDto.leadVesselUnitId,
        bargeNumber: createOperationDto.bargeNumber,
        bargeName: createOperationDto.bargeName,
        transportType: createOperationDto.transportType ?? 'BARGE',
        vesselTypeId: createOperationDto.vesselTypeId,
        clientId: createOperationDto.clientId,
        eta: createOperationDto.eta ? new Date(createOperationDto.eta) : null,
        plannedStart: createOperationDto.plannedStart
          ? new Date(createOperationDto.plannedStart)
          : null,
        plannedEnd: createOperationDto.plannedEnd
          ? new Date(createOperationDto.plannedEnd)
          : null,
        note: createOperationDto.note,
        status: createOperationDto.transportType === 'TRUCK' ? 'PLANNED' : 'WAITING_ARRIVAL',
      },
      include: {
        vesselType: true,
        client: true,
        documents: {
          include: {
            documentType: true,
          },
        },
        cargoItems: {
          include: {
            cargoType: true,
          },
        },
      },
    });
    await this.webhookDispatcher.dispatch(
      WebhookEvent.OPERATION_CREATED,
      operation,
    );

    await this.auditService.logOperationEvent({
      operationId: operation.id,
      action: 'OPERATION_CREATED',
      message: 'Operation created',
      metadata: {
        bargeNumber: operation.bargeNumber,
        bargeName: operation.bargeName,
        status: operation.status,
      },
    });

    return operation;
  }

  async findAll(filters?: {
    status?: OperationStatus;
    transportType?: TransportType;
    bargeNumber?: string;
  }) {
    return this.prisma.operation.findMany({
      where: {
        status: filters?.status,
        transportType: filters?.transportType,
        bargeNumber: filters?.bargeNumber
          ? {
              contains: filters.bargeNumber,
              mode: 'insensitive',
            }
          : undefined,
      },
      include: {
        vesselType: true,
        client: true,
        documents: {
          include: {
            documentType: true,
          },
        },
        cargoItems: {
          include: {
            cargoType: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOneOrThrow(id: string) {
    const operation = await this.prisma.operation.findUnique({
      where: { id },
      include: {
        vesselType: true,
        client: true,
        slot: true,
        documents: {
          include: {
            documentType: true,
          },
        },
      },
    });

    if (!operation) {
      throw new NotFoundException(`Operation with id "${id}" not found`);
    }

    return operation;
  }

  async findOne(id: string) {
    return this.findOneOrThrow(id);
  }

  async getOperationDelays(id: string) {
    await this.findOneOrThrow(id);

    return this.prisma.operationDelay.findMany({
      where: {
        operationId: id,
      },
      orderBy: {
        startedAt: 'desc',
      },
    });
  }

  async createOperationDelay(id: string, dto: CreateOperationDelayDto) {
    const operation = await this.findOneOrThrow(id);
    const startedAt = new Date(dto.startedAt);
    const endedAt = dto.endedAt ? new Date(dto.endedAt) : null;

    if (endedAt && endedAt <= startedAt) {
      throw new BadRequestException('endedAt must be later than startedAt');
    }

    const durationMinutes = endedAt
      ? Math.max(1, Math.round((endedAt.getTime() - startedAt.getTime()) / 60000))
      : null;

    return this.prisma.operationDelay.create({
      data: {
        portId: operation.portId,
        operationId: id,
        reason: dto.reason,
        startedAt,
        endedAt,
        durationMinutes,
        blocking: dto.blocking ?? true,
        note: dto.note,
        initiatedBy: dto.initiatedBy,
      },
    });
  }

  async getOperationEvents(id: string) {
    await this.findOneOrThrow(id);

    return this.prisma.operationEvent.findMany({
      where: {
        operationId: id,
      },
      orderBy: {
        eventAt: 'desc',
      },
    });
  }

  async createOperationEvent(id: string, dto: CreateOperationEventDto) {
    const operation = await this.findOneOrThrow(id);

    return this.prisma.operationEvent.create({
      data: {
        portId: operation.portId,
        operationId: id,
        eventType: dto.eventType,
        source: dto.source,
        justification: dto.justification,
        metadata: dto.metadata as any,
        createdBy: dto.createdBy,
      },
    });
  }

  async updateOperation(id: string, dto: UpdateOperationDto) {
    const operation = await this.findOneOrThrow(id);

    if (operation.status === 'COMPLETED') {
      throw new BadRequestException('Cannot update a completed operation');
    }

    this.ensurePlanningWindow(dto.plannedStart, dto.plannedEnd);

    if (dto.transportType && dto.transportType !== operation.transportType) {
      await this.ensureTransportTypeCompatibleWithAssignedSlot(
        operation.slotId,
        dto.transportType,
      );
    }

    const updated = await this.prisma.operation.update({
      where: { id },
      data: {
        transportType: dto.transportType ?? undefined,
        convoyId: dto.convoyId ?? undefined,
        leadVesselUnitId: dto.leadVesselUnitId ?? undefined,
        vesselTypeId: dto.vesselTypeId ?? undefined,
        clientId: dto.clientId ?? undefined,
        eta: dto.eta ? new Date(dto.eta) : undefined,
        plannedStart: dto.plannedStart ? new Date(dto.plannedStart) : undefined,
        plannedEnd: dto.plannedEnd ? new Date(dto.plannedEnd) : undefined,
        note: dto.note,
      },
      include: {
        vesselType: true,
        client: true,
        documents: {
          include: {
            documentType: true,
          },
        },
        cargoItems: {
          include: {
            cargoType: true,
          },
        },
      },
    });

    await this.auditService.logOperationEvent({
      operationId: updated.id,
      action: 'OPERATION_UPDATED',
      message: 'Operation planning fields updated',
      metadata: {
        eta: dto.eta ?? null,
        plannedStart: dto.plannedStart ?? null,
        plannedEnd: dto.plannedEnd ?? null,
        note: dto.note ?? null,
      },
    });

    await this.webhookDispatcher.dispatch(
      WebhookEvent.OPERATION_UPDATED,
      updated,
    );

    return updated;
  }

  async markCargoReady(id: string) {
    const operation = await this.findOneOrThrow(id);

    if (
      operation.status === 'IN_PROGRESS' ||
      operation.status === 'COMPLETED'
    ) {
      throw new BadRequestException(
        `Cannot change cargo readiness when operation status is "${operation.status}"`,
      );
    }

    const nextStatus = resolveOperationStatus({
      arrivalStatus: operation.arrivalStatus,
      cargoStatus: 'READY',
      documentsStatus: operation.documentsStatus,
      hasAssignedBerthOrSlot: Boolean(operation.berthId || operation.slotId),
      currentStatus: operation.status,
    });

    const updated = await this.prisma.operation.update({
      where: { id },
      data: {
        cargoStatus: 'READY',
        status: nextStatus,
      },
    });

    await this.auditService.logOperationEvent({
      operationId: updated.id,
      action: 'CARGO_MARKED_READY',
      message: 'Cargo marked as ready',
      metadata: {
        previousStatus: operation.status,
        nextStatus: updated.status,
      },
    });

    return updated;
  }

  async markDocumentsReady(id: string) {
    const operation = await this.findOneOrThrow(id);

    if (
      operation.status === 'IN_PROGRESS' ||
      operation.status === 'COMPLETED'
    ) {
      throw new BadRequestException(
        `Cannot change documents readiness when operation status is "${operation.status}"`,
      );
    }

    const nextStatus = resolveOperationStatus({
      arrivalStatus: operation.arrivalStatus,
      cargoStatus: operation.cargoStatus,
      documentsStatus: 'READY',
      hasAssignedBerthOrSlot: Boolean(operation.berthId || operation.slotId),
      currentStatus: operation.status,
    });

    const updated = await this.prisma.operation.update({
      where: { id },
      data: {
        documentsStatus: 'READY',
        status: nextStatus,
      },
    });

    await this.auditService.logOperationEvent({
      operationId: updated.id,
      action: 'DOCUMENTS_MARKED_READY',
      message: 'Documents marked as ready',
      metadata: {
        previousStatus: operation.status,
        nextStatus: updated.status,
      },
    });

    return updated;
  }

  async markArrived(id: string) {
    const operation = await this.findOneOrThrow(id);

    if (
      operation.status === 'IN_PROGRESS' ||
      operation.status === 'COMPLETED'
    ) {
      throw new BadRequestException(
        `Cannot change arrival status when operation status is "${operation.status}"`,
      );
    }

    const nextStatus = resolveOperationStatus({
      arrivalStatus: 'ARRIVED',
      cargoStatus: operation.cargoStatus,
      documentsStatus: operation.documentsStatus,
      hasAssignedBerthOrSlot: Boolean(operation.berthId || operation.slotId),
      currentStatus: operation.status,
    });

    const updated = await this.prisma.operation.update({
      where: { id },
      data: {
        arrivalStatus: 'ARRIVED',
        arrivedAt: new Date(),
        status: nextStatus,
      },
    });

    await this.auditService.logOperationEvent({
      operationId: updated.id,
      action: 'BARGE_MARKED_ARRIVED',
      message: 'Barge marked as arrived',
      metadata: {
        previousStatus: operation.status,
        nextStatus: updated.status,
        arrivedAt: updated.arrivedAt?.toISOString() ?? null,
      },
    });

    return updated;
  }

  async queueOperation(id: string) {
    const operation = await this.findOneOrThrow(id);

    if (!['READY_FOR_BERTH', 'ARRIVED_AT_ROADS', 'WAITING_ARRIVAL'].includes(operation.status)) {
      throw new BadRequestException(
        `Operation can be queued only from waiting/readiness statuses. Current status: "${operation.status}"`,
      );
    }

    const queued = await this.prisma.operation.update({
      where: { id },
      data: {
        status: 'QUEUED',
      },
    });

    await this.prisma.queueEntry.create({
      data: {
        portId: operation.portId,
        operationId: operation.id,
        priority: operation.priority,
        position: operation.queuePosition ?? 0,
        status: 'ACTIVE',
        createdBy: 'system',
      },
    });

    await this.createOperationEvent(id, {
      eventType: 'OPERATION_QUEUED',
      source: 'UI',
      createdBy: 'system',
    });

    return queued;
  }

  async assignBerth(id: string, berthId: string) {
    const operation = await this.findOneOrThrow(id);
    const berth = await this.prisma.berth.findUnique({
      where: { id: berthId },
    });

    if (!berth || berth.portId !== operation.portId) {
      throw new NotFoundException(`Berth with id "${berthId}" not found in this port`);
    }

    const updated = await this.prisma.operation.update({
      where: { id },
      data: {
        berthId,
        status: 'BERTH_ASSIGNED',
      },
    });

    await this.prisma.berth.update({
      where: { id: berthId },
      data: {
        status: 'RESERVED',
      },
    });

    await this.webhookDispatcher.dispatch(WebhookEvent.BERTH_ASSIGNED, updated);

    return updated;
  }

  async markAtBerth(id: string) {
    const operation = await this.findOneOrThrow(id);

    if (!operation.berthId && !operation.slotId) {
      throw new BadRequestException('Operation must have berth or slot assigned first');
    }

    return this.prisma.operation.update({
      where: { id },
      data: {
        status: this.getNextReadyStatus({
          ...operation,
          berthId: operation.berthId ?? operation.slotId,
          status: undefined,
        }) === 'READY_TO_START' ? 'READY_TO_START' : 'AT_BERTH',
        atBerthAt: new Date(),
      },
    });
  }

  async departOperation(id: string) {
    const operation = await this.findOneOrThrow(id);

    if (operation.status !== 'COMPLETED') {
      throw new BadRequestException('Only COMPLETED operations can be marked as departed');
    }

    return this.prisma.operation.update({
      where: { id },
      data: {
        status: 'DEPARTED',
        departedAt: new Date(),
      },
    });
  }

  async startOperation(id: string) {
    const operation = await this.findOneOrThrow(id);

    if (!['READY_TO_START', 'AT_BERTH', 'BERTH_ASSIGNED'].includes(operation.status)) {
      throw new BadRequestException(
        `Operation can be started only from READY_TO_START/AT_BERTH/BERTH_ASSIGNED status. Current status: "${operation.status}"`,
      );
    }

    if (!operation.slotId) {
      throw new BadRequestException(
        'Operation must have an assigned slot before it can be started',
      );
    }

    const updated = await this.prisma.operation.update({
      where: { id },
      data: {
        status: 'IN_PROGRESS',
        actualStart: new Date(),
        loadingStartedAt: new Date(),
      },
      include: {
        documents: {
          include: {
            documentType: true,
          },
        },
        cargoItems: {
          include: {
            cargoType: true,
          },
        },
        client: true,
        vesselType: true,
      },
    });

    if (updated.slotId) {
      await this.prisma.slot.update({
        where: { id: updated.slotId },
        data: {
          status: 'IN_USE',
        },
      });
    }

    await this.prisma.operationExecution.create({
      data: {
        portId: updated.portId,
        operationId: updated.id,
        status: 'ACTIVE',
        startedAt: updated.actualStart ?? new Date(),
        plannedVolume: updated.plannedVolume ?? undefined,
        plannedProductivity: updated.plannedProductivity ?? undefined,
      },
    });

    await this.auditService.logOperationEvent({
      operationId: updated.id,
      action: 'OPERATION_STARTED',
      message: 'Operation started',
      metadata: {
        previousStatus: operation.status,
        nextStatus: updated.status,
        actualStart: updated.actualStart?.toISOString() ?? null,
        slotId: updated.slotId ?? null,
      },
    });

    await this.webhookDispatcher.dispatch(
      WebhookEvent.OPERATION_STARTED,
      updated,
    );

    return updated;
  }

  async completeOperation(id: string) {
    const operation = await this.findOneOrThrow(id);

    if (operation.status !== 'IN_PROGRESS') {
      throw new BadRequestException(
        `Operation can be completed only from IN_PROGRESS status. Current status: "${operation.status}"`,
      );
    }

    const updated = await this.prisma.operation.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        actualFinish: new Date(),
        loadingFinishedAt: new Date(),
      },
      include: {
        documents: {
          include: {
            documentType: true,
          },
        },
        cargoItems: {
          include: {
            cargoType: true,
          },
        },
        client: true,
        vesselType: true,
      },
    });

    if (updated.slotId) {
      await this.prisma.slot.update({
        where: { id: updated.slotId },
        data: {
          status: 'AVAILABLE',
        },
      });
    }

    await this.prisma.operationExecution.updateMany({
      where: {
        operationId: updated.id,
        status: {
          in: ['PLANNED', 'ACTIVE', 'PAUSED'],
        },
      },
      data: {
        status: 'COMPLETED',
        completedAt: updated.actualFinish ?? new Date(),
        actualVolume: updated.actualVolume ?? undefined,
        actualProductivity: updated.actualProductivity ?? undefined,
      },
    });

    await this.auditService.logOperationEvent({
      operationId: updated.id,
      action: 'OPERATION_COMPLETED',
      message: 'Operation completed',
      metadata: {
        previousStatus: operation.status,
        nextStatus: updated.status,
        actualFinish: updated.actualFinish?.toISOString() ?? null,
        slotId: updated.slotId ?? null,
      },
    });

    await this.webhookDispatcher.dispatch(
      WebhookEvent.OPERATION_COMPLETED,
      updated,
    );

    return updated;
  }

  async holdOperation(id: string, dto: HoldOperationDto) {
    const operation = await this.findOneOrThrow(id);

    if (['COMPLETED', 'DEPARTED', 'CANCELLED'].includes(operation.status)) {
      throw new BadRequestException(
        'Terminal operation cannot be paused',
      );
    }

    if (operation.status === 'PAUSED') {
      throw new BadRequestException('Operation is already PAUSED');
    }

    const updated = await this.prisma.operation.update({
      where: { id },
      data: {
        status: 'PAUSED',
        statusBeforeHold: operation.status,
        holdReason: dto.reason,
        holdAt: new Date(),
      },
      include: {
        slot: true,
      },
    });

    if (updated.slotId) {
      const nextSlotStatus = dto.blockAssignedSlot
        ? 'BLOCKED'
        : operation.status === 'IN_PROGRESS'
          ? 'IN_USE'
          : 'RESERVED';

      await this.prisma.slot.update({
        where: { id: updated.slotId },
        data: {
          status: nextSlotStatus,
        },
      });
    }

    await this.auditService.logOperationEvent({
      operationId: updated.id,
      action: 'OPERATION_ON_HOLD',
      message: 'Operation paused',
      metadata: {
        previousStatus: operation.status,
        nextStatus: updated.status,
        holdReason: dto.reason,
        holdAt: updated.holdAt?.toISOString() ?? null,
        blockAssignedSlot: dto.blockAssignedSlot ?? false,
        slotId: updated.slotId ?? null,
      },
    });

    await this.webhookDispatcher.dispatch(
      WebhookEvent.OPERATION_ON_HOLD,
      updated,
    );

    await this.prisma.operationExecution.updateMany({
      where: {
        operationId: updated.id,
        status: 'ACTIVE',
      },
      data: {
        status: 'PAUSED',
        pausedAt: updated.holdAt ?? new Date(),
      },
    });

    return updated;
  }

  async resumeOperation(id: string) {
    const operation = await this.findOneOrThrow(id);

    if (operation.status !== 'PAUSED') {
      throw new BadRequestException('Only PAUSED operations can be resumed');
    }

    const resumedStatus =
      operation.statusBeforeHold === 'IN_PROGRESS'
        ? 'IN_PROGRESS'
        : resolveOperationStatus({
            arrivalStatus: operation.arrivalStatus,
            cargoStatus: operation.cargoStatus,
            documentsStatus: operation.documentsStatus,
            hasAssignedBerthOrSlot: Boolean(operation.berthId || operation.slotId),
          });

    const updated = await this.prisma.operation.update({
      where: { id },
      data: {
        status: resumedStatus,
        statusBeforeHold: null,
        resumedAt: new Date(),
      },
      include: {
        slot: true,
      },
    });

    if (updated.slotId) {
      await this.prisma.slot.update({
        where: { id: updated.slotId },
        data: {
          status: resumedStatus === 'IN_PROGRESS' ? 'IN_USE' : 'RESERVED',
        },
      });
    }

    await this.auditService.logOperationEvent({
      operationId: updated.id,
      action: 'OPERATION_RESUMED',
      message: 'Operation resumed from ON_HOLD',
      metadata: {
        previousStatus: operation.status,
        resumedStatus,
        holdReason: operation.holdReason ?? null,
        resumedAt: updated.resumedAt?.toISOString() ?? null,
        slotId: updated.slotId ?? null,
      },
    });

    await this.webhookDispatcher.dispatch(
      WebhookEvent.OPERATION_RESUMED,
      updated,
    );

    await this.prisma.operationExecution.updateMany({
      where: {
        operationId: updated.id,
        status: 'PAUSED',
      },
      data: {
        status: resumedStatus === 'IN_PROGRESS' ? 'ACTIVE' : 'PLANNED',
        resumedAt: updated.resumedAt ?? new Date(),
      },
    });

    return updated;
  }

  async findAwaitingArrival() {
    return this.prisma.operation.findMany({
      where: {
        arrivalStatus: 'NOT_ARRIVED',
        status: {
          in: ['DRAFT', 'PLANNED', 'WAITING_ARRIVAL'],
        },
      },
      include: {
        vesselType: true,
        client: true,
        documents: {
          include: {
            documentType: true,
          },
        },
        cargoItems: {
          include: {
            cargoType: true,
          },
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
    });
  }

  async findAwaitingReadiness() {
    return this.prisma.operation.findMany({
      where: {
        arrivalStatus: 'ARRIVED',
        status: {
          in: ['ARRIVED_AT_ROADS', 'READY_FOR_BERTH', 'QUEUED', 'BERTH_ASSIGNED', 'AT_BERTH'],
        },
        OR: [{ cargoStatus: 'PENDING' }, { documentsStatus: 'PENDING' }],
      },
      include: {
        vesselType: true,
        client: true,
        documents: {
          include: {
            documentType: true,
          },
        },
        cargoItems: {
          include: {
            cargoType: true,
          },
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
    });
  }

  async findReadyForQueue() {
    return this.prisma.operation.findMany({
      where: {
        status: {
          in: ['READY_FOR_BERTH', 'QUEUED', 'BERTH_ASSIGNED', 'AT_BERTH', 'READY_TO_START'],
        },
      },
      include: {
        vesselType: true,
        client: true,
        documents: {
          include: {
            documentType: true,
          },
        },
        cargoItems: {
          include: {
            cargoType: true,
          },
        },
      },
      orderBy: {
        plannedStart: 'asc',
      },
    });
  }

  async findInProgress() {
    return this.prisma.operation.findMany({
      where: {
        status: 'IN_PROGRESS',
      },
      orderBy: {
        actualStart: 'asc',
      },
      include: {
        vesselType: true,
        client: true,
        documents: {
          include: {
            documentType: true,
          },
        },
        cargoItems: {
          include: {
            cargoType: true,
          },
        },
      },
    });
  }

  async findCompleted() {
    return this.prisma.operation.findMany({
      where: {
        status: 'COMPLETED',
      },
      include: {
        vesselType: true,
        client: true,
        documents: {
          include: {
            documentType: true,
          },
        },
        cargoItems: {
          include: {
            cargoType: true,
          },
        },
      },
      orderBy: {
        actualFinish: 'desc',
      },
    });
  }

  async findOnHold() {
    return this.prisma.operation.findMany({
      where: {
        status: 'PAUSED',
      },
      include: {
        vesselType: true,
        client: true,
        documents: {
          include: {
            documentType: true,
          },
        },
        cargoItems: {
          include: {
            cargoType: true,
          },
        },
      },
      orderBy: {
        updatedAt: 'desc',
      },
    });
  }

  async getDashboard() {
    const [
      awaitingArrival,
      awaitingReadiness,
      readyForQueue,
      inProgress,
      onHold,
      completed,
    ] = await Promise.all([
      this.prisma.operation.findMany({
        where: {
          arrivalStatus: 'NOT_ARRIVED',
          status: {
            in: ['DRAFT', 'PLANNED', 'WAITING_ARRIVAL'],
          },
        },
        orderBy: {
          createdAt: 'asc',
        },
      }),
      this.prisma.operation.findMany({
        where: {
          arrivalStatus: 'ARRIVED',
          status: {
            in: ['ARRIVED_AT_ROADS', 'READY_FOR_BERTH', 'QUEUED', 'BERTH_ASSIGNED', 'AT_BERTH'],
          },
          OR: [{ cargoStatus: 'PENDING' }, { documentsStatus: 'PENDING' }],
        },
        orderBy: {
          createdAt: 'asc',
        },
      }),
      this.prisma.operation.findMany({
        where: {
          status: {
            in: ['READY_FOR_BERTH', 'QUEUED', 'BERTH_ASSIGNED', 'AT_BERTH', 'READY_TO_START'],
          },
        },
        orderBy: {
          plannedStart: 'asc',
        },
      }),
      this.prisma.operation.findMany({
        where: {
          status: 'IN_PROGRESS',
        },
        orderBy: {
          actualStart: 'asc',
        },
      }),
      this.prisma.operation.findMany({
        where: {
          status: 'PAUSED',
        },
        orderBy: {
          updatedAt: 'desc',
        },
      }),
      this.prisma.operation.findMany({
        where: {
          status: 'COMPLETED',
        },
        orderBy: {
          actualFinish: 'desc',
        },
        take: 20,
      }),
    ]);

    return {
      summary: {
        awaitingArrival: awaitingArrival.length,
        awaitingReadiness: awaitingReadiness.length,
        readyForQueue: readyForQueue.length,
        inProgress: inProgress.length,
        onHold: onHold.length,
        completed: completed.length,
      },
      awaitingArrival,
      awaitingReadiness,
      readyForQueue,
      inProgress,
      onHold,
      completed,
    };
  }

  async getOperationAuditLogs(id: string) {
    await this.findOneOrThrow(id);

    return this.prisma.auditLog.findMany({
      where: {
        operationId: id,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOneFull(id: string) {
    const operation = await this.prisma.operation.findUnique({
      where: { id },
      include: {
        vesselType: true,
        client: true,
        slot: true,
        documents: {
          include: {
            documentType: true,
          },
          orderBy: {
            createdAt: 'asc',
          },
        },
        cargoItems: {
          include: {
            cargoType: true,
          },
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
    });

    if (!operation) {
      throw new NotFoundException(`Operation with id "${id}" not found`);
    }

    const requiredDocumentTypes = await this.prisma.documentType.findMany({
      where: {
        isActive: true,
        isRequired: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    const uploadedTypeIds = new Set(
      operation.documents.map((doc) => doc.documentTypeId),
    );

    const missingRequiredDocuments = requiredDocumentTypes.filter(
      (docType) => !uploadedTypeIds.has(docType.id),
    );

    const documentsSummary = {
      total: operation.documents.length,
      verifiedCount: operation.documents.filter((doc) => doc.status === 'VERIFIED')
        .length,
      rejectedCount: operation.documents.filter((doc) => doc.status === 'REJECTED')
        .length,
      pendingCount: operation.documents.filter((doc) =>
        ['NOT_UPLOADED', 'UPLOADED', 'UNDER_REVIEW'].includes(doc.status),
      ).length,
      requiredTotal: requiredDocumentTypes.length,
      missingRequiredCount: missingRequiredDocuments.length,
      missingRequiredDocuments,
      allRequiredPresent: missingRequiredDocuments.length === 0,
      allVerified:
        operation.documents.length > 0 &&
        operation.documents.every((doc) =>
          ['VERIFIED', 'WAIVED'].includes(doc.status),
        ),
    };

    const cargoSummary = {
      total: operation.cargoItems.length,
      readyCount: operation.cargoItems.filter((item) => item.status === 'READY')
        .length,
      pendingCount: operation.cargoItems.filter(
        (item) => item.status === 'PENDING',
      ).length,
      hasCargoItems: operation.cargoItems.length > 0,
      allReady:
        operation.cargoItems.length > 0 &&
        operation.cargoItems.every((item) => item.status === 'READY'),
    };

    const audit = await this.prisma.auditLog.findMany({
      where: {
        operationId: id,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return {
      operation,
      summaries: {
        documents: documentsSummary,
        cargo: cargoSummary,
      },
      audit,
    };
  }

  async getDashboardFull() {
    const [
      awaitingArrival,
      awaitingReadiness,
      readyForQueue,
      inProgress,
      onHold,
      completed,
      missingDocuments,
      missingCargo,
      slotAssignedButNotArrived,
      overduePlannedStart,
    ] = await Promise.all([
      this.prisma.operation.findMany({
        where: {
          arrivalStatus: 'NOT_ARRIVED',
          status: {
            in: ['DRAFT', 'PLANNED', 'WAITING_ARRIVAL'],
          },
        },
        include: {
          vesselType: true,
          client: true,
          slot: true,
        },
        orderBy: {
          createdAt: 'asc',
        },
      }),
      this.prisma.operation.findMany({
        where: {
          arrivalStatus: 'ARRIVED',
          status: {
            in: ['ARRIVED_AT_ROADS', 'READY_FOR_BERTH', 'QUEUED', 'BERTH_ASSIGNED', 'AT_BERTH'],
          },
          OR: [{ cargoStatus: 'PENDING' }, { documentsStatus: 'PENDING' }],
        },
        include: {
          vesselType: true,
          client: true,
          slot: true,
        },
        orderBy: {
          createdAt: 'asc',
        },
      }),
      this.prisma.operation.findMany({
        where: {
          status: {
            in: ['READY_FOR_BERTH', 'QUEUED', 'BERTH_ASSIGNED', 'AT_BERTH', 'READY_TO_START'],
          },
        },
        include: {
          vesselType: true,
          client: true,
          slot: true,
        },
        orderBy: {
          plannedStart: 'asc',
        },
      }),
      this.prisma.operation.findMany({
        where: {
          status: 'IN_PROGRESS',
        },
        include: {
          vesselType: true,
          client: true,
          slot: true,
        },
        orderBy: {
          actualStart: 'asc',
        },
      }),
      this.prisma.operation.findMany({
        where: {
          status: 'PAUSED',
        },
        include: {
          vesselType: true,
          client: true,
          slot: true,
        },
        orderBy: {
          updatedAt: 'desc',
        },
      }),
      this.prisma.operation.findMany({
        where: {
          status: 'COMPLETED',
        },
        include: {
          vesselType: true,
          client: true,
          slot: true,
        },
        orderBy: {
          actualFinish: 'desc',
        },
        take: 20,
      }),
      this.prisma.operation.findMany({
        where: {
          documentsStatus: 'PENDING',
          status: {
            in: this.activeOperationStatuses,
          },
        },
        include: {
          client: true,
          slot: true,
        },
        orderBy: {
          createdAt: 'asc',
        },
      }),
      this.prisma.operation.findMany({
        where: {
          cargoStatus: 'PENDING',
          status: {
            in: this.activeOperationStatuses,
          },
        },
        include: {
          client: true,
          slot: true,
        },
        orderBy: {
          createdAt: 'asc',
        },
      }),
      this.prisma.operation.findMany({
        where: {
          slotId: {
            not: null,
          },
          arrivalStatus: 'NOT_ARRIVED',
          status: {
            in: this.activeOperationStatuses,
          },
        },
        include: {
          client: true,
          slot: true,
        },
        orderBy: {
          plannedStart: 'asc',
        },
      }),
      this.prisma.operation.findMany({
        where: {
          plannedStart: {
            not: null,
            lt: new Date(),
          },
          status: {
            in: ['PLANNED', 'WAITING_ARRIVAL', 'ARRIVED_AT_ROADS', 'READY_FOR_BERTH', 'QUEUED', 'BERTH_ASSIGNED', 'AT_BERTH', 'READY_TO_START', 'PAUSED'],
          },
        },
        include: {
          client: true,
          slot: true,
        },
        orderBy: {
          plannedStart: 'asc',
        },
      }),
    ]);

    return {
      summary: {
        awaitingArrival: awaitingArrival.length,
        awaitingReadiness: awaitingReadiness.length,
        readyForQueue: readyForQueue.length,
        inProgress: inProgress.length,
        onHold: onHold.length,
        completed: completed.length,
      },
      groups: {
        awaitingArrival,
        awaitingReadiness,
        readyForQueue,
        inProgress,
        onHold,
        completed,
      },
      alerts: {
        missingDocuments: {
          count: missingDocuments.length,
          items: missingDocuments,
        },
        missingCargo: {
          count: missingCargo.length,
          items: missingCargo,
        },
        slotAssignedButNotArrived: {
          count: slotAssignedButNotArrived.length,
          items: slotAssignedButNotArrived,
        },
        overduePlannedStart: {
          count: overduePlannedStart.length,
          items: overduePlannedStart,
        },
      },
    };
  }

  private ensurePlanningWindow(
    plannedStart?: string | null,
    plannedEnd?: string | null,
  ) {
    if (!plannedStart || !plannedEnd) {
      return;
    }

    const start = new Date(plannedStart);
    const end = new Date(plannedEnd);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new BadRequestException('plannedStart and plannedEnd must be valid dates');
    }

    if (end <= start) {
      throw new BadRequestException('plannedEnd must be later than plannedStart');
    }
  }

  private async ensureTransportTypeCompatibleWithAssignedSlot(
    slotId: string | null | undefined,
    nextTransportType: TransportType,
  ) {
    if (!slotId) {
      return;
    }

    const slot = await this.prisma.slot.findUnique({
      where: { id: slotId },
    });

    if (!slot) {
      return;
    }

    const expectedSlotType =
      nextTransportType === TransportType.TRUCK ? SlotType.TRUCK : SlotType.BARGE;

    if (slot.slotType !== expectedSlotType) {
      throw new BadRequestException(
        `Assigned slot "${slot.id}" is a "${slot.slotType}" slot and is incompatible with transport type "${nextTransportType}"`,
      );
    }
  }
}
