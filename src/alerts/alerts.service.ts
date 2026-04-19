import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { WebhookEvent } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAlertDto } from './dto/create-alert.dto';
import { ResolveAlertDto } from './dto/resolve-alert.dto';
import { FindAlertsDto } from './dto/find-alerts.dto';
import { WebhookDispatcherService } from '../webhooks/webhook-dispatcher.service';

@Injectable()
export class AlertsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly webhookDispatcher: WebhookDispatcherService,
  ) {}

  async create(dto: CreateAlertDto) {
    await this.ensurePort(dto.portId);
    await this.validateRelations(dto);

    const alert = await this.prisma.alert.create({
      data: dto,
    });

    await this.webhookDispatcher.dispatch(WebhookEvent.ALERT_CREATED, alert);

    return alert;
  }

  async findAll(query: FindAlertsDto) {
    return this.prisma.alert.findMany({
      where: {
        portId: query.portId || undefined,
        severity: query.severity || undefined,
        category: query.category || undefined,
        resolvedAt:
          query.status === 'open'
            ? null
            : query.status === 'resolved'
              ? { not: null }
              : undefined,
      },
      orderBy: [{ resolvedAt: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async resolve(id: string, dto: ResolveAlertDto) {
    const alert = await this.prisma.alert.findUnique({
      where: { id },
    });

    if (!alert) {
      throw new NotFoundException(`Alert with id "${id}" not found`);
    }

    const updated = await this.prisma.alert.update({
      where: { id },
      data: {
        resolvedAt: new Date(),
        resolvedBy: dto.resolvedBy,
        resolutionNote: dto.resolutionNote,
      },
    });

    await this.webhookDispatcher.dispatch(WebhookEvent.ALERT_RESOLVED, updated);

    return updated;
  }

  async recalculatePortAlerts(portId: string) {
    await this.ensurePort(portId);

    const now = new Date();

    const [
      operationsMissingDocs,
      operationsCargoPending,
      overdueOperations,
      activeQueueEntries,
      truckVisitsStuckAtGate,
      truckNoShows,
      berthConflicts,
      resourceAssignments,
      openDelays,
    ] = await Promise.all([
      this.prisma.operation.findMany({
        where: {
          portId,
          status: {
            in: ['WAITING_ARRIVAL', 'ARRIVED_AT_ROADS', 'READY_FOR_BERTH', 'QUEUED', 'BERTH_ASSIGNED', 'AT_BERTH', 'READY_TO_START', 'IN_PROGRESS', 'PAUSED'],
          },
          documentsStatus: 'PENDING',
        },
      }),
      this.prisma.operation.findMany({
        where: {
          portId,
          status: {
            in: ['ARRIVED_AT_ROADS', 'READY_FOR_BERTH', 'QUEUED', 'BERTH_ASSIGNED', 'AT_BERTH', 'READY_TO_START', 'IN_PROGRESS', 'PAUSED'],
          },
          cargoStatus: 'PENDING',
        },
      }),
      this.prisma.operation.findMany({
        where: {
          portId,
          plannedEnd: { lt: now },
          status: {
            in: ['WAITING_ARRIVAL', 'ARRIVED_AT_ROADS', 'READY_FOR_BERTH', 'QUEUED', 'BERTH_ASSIGNED', 'AT_BERTH', 'READY_TO_START', 'IN_PROGRESS', 'PAUSED'],
          },
        },
      }),
      this.prisma.queueEntry.findMany({
        where: {
          portId,
          status: 'ACTIVE',
        },
      }),
      this.prisma.truckVisit.findMany({
        where: {
          portId,
          status: {
            in: ['AT_GATE', 'SECURITY_CHECK'],
          },
        },
      }),
      this.prisma.truckVisit.findMany({
        where: {
          portId,
          status: {
            in: ['SCHEDULED', 'PRECHECK_PENDING', 'APPROVED'],
          },
          plannedArrival: { lt: new Date(now.getTime() - 2 * 60 * 60 * 1000) },
          arrivedAt: null,
        },
      }),
      this.prisma.operation.groupBy({
        by: ['berthId'],
        where: {
          portId,
          berthId: { not: null },
          status: {
            in: ['BERTH_ASSIGNED', 'AT_BERTH', 'READY_TO_START', 'IN_PROGRESS', 'PAUSED'],
          },
        },
        _count: { berthId: true },
        having: {
          berthId: {
            _count: {
              gt: 1,
            },
          },
        },
      }),
      this.prisma.resourceAssignment.findMany({
        where: {
          portId,
          OR: [{ assignedUntil: null }, { assignedUntil: { gt: now } }],
        },
        include: {
          resource: true,
        },
      }),
      this.prisma.operationDelay.findMany({
        where: {
          portId,
          endedAt: null,
          blocking: true,
        },
      }),
    ]);

    for (const operation of operationsMissingDocs) {
      await this.syncOpenAlert({
        portId,
        category: 'DOCUMENTS',
        severity: 'HIGH',
        title: 'missing-mandatory-documents',
        message: `Operation ${operation.bargeNumber} is missing required documents`,
        operationId: operation.id,
      });
    }

    for (const operation of operationsCargoPending) {
      await this.syncOpenAlert({
        portId,
        category: 'CARGO',
        severity: 'HIGH',
        title: 'cargo-not-ready',
        message: `Operation ${operation.bargeNumber} cargo is not ready for execution`,
        operationId: operation.id,
      });
    }

    for (const operation of overdueOperations) {
      await this.syncOpenAlert({
        portId,
        category: 'OPERATION',
        severity: 'HIGH',
        title: 'operation-overdue-by-plan',
        message: `Operation ${operation.bargeNumber} is overdue against planned end`,
        operationId: operation.id,
      });
    }

    for (const entry of activeQueueEntries) {
      if (now.getTime() - entry.createdAt.getTime() > 6 * 60 * 60 * 1000) {
        await this.syncOpenAlert({
          portId,
          category: 'QUEUE',
          severity: 'MEDIUM',
          title: 'long-waiting-in-queue',
          message: `Queue entry ${entry.id} has been waiting for more than 6 hours`,
          queueEntryId: entry.id,
          operationId: entry.operationId ?? undefined,
          truckVisitId: entry.truckVisitId ?? undefined,
        });
      }
    }

    for (const visit of truckVisitsStuckAtGate) {
      const updatedAt = visit.updatedAt ?? visit.createdAt;
      if (now.getTime() - updatedAt.getTime() > 2 * 60 * 60 * 1000) {
        await this.syncOpenAlert({
          portId,
          category: 'TRUCK',
          severity: 'HIGH',
          title: 'truck-stuck-at-gate',
          message: `Truck visit ${visit.referenceNumber ?? visit.truckNumber} is stuck at gate/security`,
          truckVisitId: visit.id,
        });
      }
    }

    for (const visit of truckNoShows) {
      await this.syncOpenAlert({
        portId,
        category: 'TRUCK',
        severity: 'MEDIUM',
        title: 'truck-no-show',
        message: `Truck visit ${visit.referenceNumber ?? visit.truckNumber} did not arrive in the planned window`,
        truckVisitId: visit.id,
      });
    }

    for (const conflict of berthConflicts) {
      if (!conflict.berthId) {
        continue;
      }

      await this.syncOpenAlert({
        portId,
        category: 'BERTH',
        severity: 'CRITICAL',
        title: 'berth-conflict',
        message: `Berth ${conflict.berthId} has conflicting active operations`,
        berthId: conflict.berthId,
      });
    }

    for (const assignment of resourceAssignments) {
      if (assignment.resource.status === 'OUT_OF_SERVICE' || assignment.resource.status === 'BLOCKED') {
        await this.syncOpenAlert({
          portId,
          category: 'RESOURCE',
          severity: 'CRITICAL',
          title: 'resource-unavailable-before-start',
          message: `Assigned resource ${assignment.resource.code} is unavailable`,
          resourceId: assignment.resourceId,
          operationId: assignment.operationId ?? undefined,
          truckVisitId: assignment.truckVisitId ?? undefined,
        });
      }
    }

    for (const delay of openDelays) {
      if (now.getTime() - delay.startedAt.getTime() > 2 * 60 * 60 * 1000) {
        await this.syncOpenAlert({
          portId,
          category: 'OPERATION',
          severity: 'HIGH',
          title: 'excessive-downtime',
          message: `Operation ${delay.operationId} has blocking downtime exceeding 2 hours`,
          operationId: delay.operationId ?? undefined,
        });
      }
    }

    await this.resolveStaleAlerts(
      portId,
      operationsMissingDocs.map((item) => ({ operationId: item.id })),
      'missing-mandatory-documents',
      'operationId',
    );
    await this.resolveStaleAlerts(
      portId,
      operationsCargoPending.map((item) => ({ operationId: item.id })),
      'cargo-not-ready',
      'operationId',
    );
    await this.resolveStaleAlerts(
      portId,
      overdueOperations.map((item) => ({ operationId: item.id })),
      'operation-overdue-by-plan',
      'operationId',
    );
    await this.resolveStaleAlerts(
      portId,
      truckNoShows.map((item) => ({ truckVisitId: item.id })),
      'truck-no-show',
      'truckVisitId',
    );
    await this.resolveStaleAlerts(
      portId,
      truckVisitsStuckAtGate
        .filter((visit) => now.getTime() - visit.updatedAt.getTime() > 2 * 60 * 60 * 1000)
        .map((item) => ({ truckVisitId: item.id })),
      'truck-stuck-at-gate',
      'truckVisitId',
    );
    await this.resolveStaleAlerts(
      portId,
      berthConflicts.filter((item) => item.berthId).map((item) => ({ berthId: item.berthId! })),
      'berth-conflict',
      'berthId',
    );
    await this.resolveStaleAlerts(
      portId,
      resourceAssignments
        .filter((item) => item.resource.status === 'OUT_OF_SERVICE' || item.resource.status === 'BLOCKED')
        .map((item) => ({ resourceId: item.resourceId })),
      'resource-unavailable-before-start',
      'resourceId',
    );
    await this.resolveStaleAlerts(
      portId,
      openDelays
        .filter((delay) => delay.operationId && now.getTime() - delay.startedAt.getTime() > 2 * 60 * 60 * 1000)
        .map((delay) => ({ operationId: delay.operationId as string })),
      'excessive-downtime',
      'operationId',
    );

    return this.findAll({ portId, status: 'open' });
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

  private async validateRelations(dto: CreateAlertDto) {
    if (dto.operationId) {
      const operation = await this.prisma.operation.findUnique({
        where: { id: dto.operationId },
      });

      if (!operation || operation.portId !== dto.portId) {
        throw new BadRequestException(
          'Operation does not belong to the same port as the alert',
        );
      }
    }

    if (dto.truckVisitId) {
      const truckVisit = await this.prisma.truckVisit.findUnique({
        where: { id: dto.truckVisitId },
      });

      if (!truckVisit || truckVisit.portId !== dto.portId) {
        throw new BadRequestException(
          'Truck visit does not belong to the same port as the alert',
        );
      }
    }

    if (dto.queueEntryId) {
      const queueEntry = await this.prisma.queueEntry.findUnique({
        where: { id: dto.queueEntryId },
      });

      if (!queueEntry || queueEntry.portId !== dto.portId) {
        throw new BadRequestException(
          'Queue entry does not belong to the same port as the alert',
        );
      }
    }

    if (dto.berthId) {
      const berth = await this.prisma.berth.findUnique({
        where: { id: dto.berthId },
      });

      if (!berth || berth.portId !== dto.portId) {
        throw new BadRequestException(
          'Berth does not belong to the same port as the alert',
        );
      }
    }

    if (dto.resourceId) {
      const resource = await this.prisma.portResource.findUnique({
        where: { id: dto.resourceId },
      });

      if (!resource || resource.portId !== dto.portId) {
        throw new BadRequestException(
          'Resource does not belong to the same port as the alert',
        );
      }
    }
  }

  private async syncOpenAlert(dto: CreateAlertDto) {
    const existing = await this.prisma.alert.findFirst({
      where: {
        portId: dto.portId,
        title: dto.title,
        resolvedAt: null,
        operationId: dto.operationId ?? null,
        truckVisitId: dto.truckVisitId ?? null,
        queueEntryId: dto.queueEntryId ?? null,
        berthId: dto.berthId ?? null,
        resourceId: dto.resourceId ?? null,
      },
    });

    if (existing) {
      return existing;
    }

    const alert = await this.prisma.alert.create({
      data: dto,
    });

    await this.webhookDispatcher.dispatch(WebhookEvent.ALERT_CREATED, alert);

    return alert;
  }

  private async resolveStaleAlerts(
    portId: string,
    activeItems: Array<
      Partial<Record<'operationId' | 'truckVisitId' | 'queueEntryId' | 'berthId' | 'resourceId', string>>
    >,
    title: string,
    field: 'operationId' | 'truckVisitId' | 'queueEntryId' | 'berthId' | 'resourceId',
  ) {
    const activeIds = new Set(
      activeItems
        .map((item) => item[field])
        .filter((value): value is string => typeof value === 'string' && value.length > 0),
    );

    const openAlerts = await this.prisma.alert.findMany({
      where: {
        portId,
        title,
        resolvedAt: null,
      },
    });

    for (const alert of openAlerts) {
      const entityId = alert[field];

      if (entityId && !activeIds.has(entityId)) {
        const updated = await this.prisma.alert.update({
          where: { id: alert.id },
          data: {
            resolvedAt: new Date(),
            resolvedBy: 'system',
            resolutionNote: 'Automatically resolved during alert recalculation',
          },
        });

        await this.webhookDispatcher.dispatch(WebhookEvent.ALERT_RESOLVED, updated);
      }
    }
  }
}
