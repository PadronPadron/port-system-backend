import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class KpiService {
  constructor(private readonly prisma: PrismaService) {}

  async getPortCurrentSnapshot(portId: string) {
    await this.ensurePort(portId);

    const [
      berthCount,
      activeBerthWindows,
      queueCount,
      openAlerts,
      activeOperations,
      completedToday,
      completedTruckVisits,
      documentReviews,
      cargoReadinessItems,
    ] = await Promise.all([
      this.prisma.berth.count({
        where: { portId, isActive: true },
      }),
      this.prisma.berthWindow.count({
        where: {
          portId,
          startAt: { lte: new Date() },
          endAt: { gte: new Date() },
        },
      }),
      this.prisma.queueEntry.count({
        where: {
          portId,
          status: { in: ['ACTIVE', 'FROZEN'] },
        },
      }),
      this.prisma.alert.count({
        where: {
          portId,
          resolvedAt: null,
        },
      }),
      this.prisma.operation.count({
        where: {
          portId,
          status: { in: ['PLANNED', 'WAITING_ARRIVAL', 'ARRIVED_AT_ROADS', 'READY_FOR_BERTH', 'QUEUED', 'BERTH_ASSIGNED', 'AT_BERTH', 'READY_TO_START', 'IN_PROGRESS', 'PAUSED'] },
        },
      }),
      this.prisma.operation.count({
        where: {
          portId,
          status: 'COMPLETED',
          actualFinish: {
            gte: this.startOfToday(),
          },
        },
      }),
      this.prisma.truckVisit.findMany({
        where: {
          portId,
          status: 'COMPLETED',
          completedAt: { not: null },
          arrivedAt: { not: null },
        },
        select: {
          arrivedAt: true,
          completedAt: true,
        },
      }),
      this.prisma.operationDocument.findMany({
        where: {
          operation: { portId },
          verifiedAt: { not: null },
        },
        select: {
          createdAt: true,
          verifiedAt: true,
        },
      }),
      this.prisma.operationCargoItem.findMany({
        where: {
          operation: { portId },
          readyAt: { not: null },
        },
        select: {
          createdAt: true,
          readyAt: true,
        },
      }),
    ]);

    return {
      portId,
      berthUtilization:
        berthCount === 0 ? 0 : Number(((activeBerthWindows / berthCount) * 100).toFixed(2)),
      activeBerthWindows,
      queueCount,
      openAlerts,
      activeOperations,
      completedToday,
      avgTruckTurnaroundMinutes: this.averageMinutes(
        completedTruckVisits.map((visit) => ({
          startedAt: visit.arrivedAt,
          endedAt: visit.completedAt,
        })),
      ),
      avgDocumentReadinessLeadMinutes: this.averageMinutes(
        documentReviews.map((item) => ({
          startedAt: item.createdAt,
          endedAt: item.verifiedAt,
        })),
      ),
      avgCargoReadinessLeadMinutes: this.averageMinutes(
        cargoReadinessItems.map((item) => ({
          startedAt: item.createdAt,
          endedAt: item.readyAt,
        })),
      ),
    };
  }

  async getPortDailySummary(portId: string) {
    await this.ensurePort(portId);

    const startOfToday = this.startOfToday();
    const endOfToday = new Date(startOfToday);
    endOfToday.setUTCDate(endOfToday.getUTCDate() + 1);

    const [operationsStarted, operationsCompleted, incidentsCreated, truckVisitsCompleted] =
      await Promise.all([
        this.prisma.operation.count({
          where: {
            portId,
            actualStart: {
              gte: startOfToday,
              lt: endOfToday,
            },
          },
        }),
        this.prisma.operation.count({
          where: {
            portId,
            actualFinish: {
              gte: startOfToday,
              lt: endOfToday,
            },
          },
        }),
        this.prisma.incident.count({
          where: {
            portId,
            createdAt: {
              gte: startOfToday,
              lt: endOfToday,
            },
          },
        }),
        this.prisma.truckVisit.count({
          where: {
            portId,
            completedAt: {
              gte: startOfToday,
              lt: endOfToday,
            },
          },
        }),
      ]);

    return {
      portId,
      date: startOfToday.toISOString(),
      operationsStarted,
      operationsCompleted,
      incidentsCreated,
      truckVisitsCompleted,
    };
  }

  async getClientOverview(clientId: string, portId?: string) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
    });

    if (!client) {
      throw new NotFoundException(`Client with id "${clientId}" not found`);
    }

    const where = {
      clientId,
      portId: portId || undefined,
    };

    const [operations, truckVisits, pendingDocuments, openIssues] = await Promise.all([
      this.prisma.operation.count({ where }),
      this.prisma.truckVisit.count({ where }),
      this.prisma.operationDocument.count({
        where: {
          operation: where,
          status: {
            in: ['NOT_UPLOADED', 'UPLOADED', 'UNDER_REVIEW', 'REJECTED', 'EXPIRED'],
          },
        },
      }),
      this.prisma.alert.count({
        where: {
          operation: where,
          resolvedAt: null,
        } as any,
      }),
    ]);

    return {
      clientId,
      portId: portId ?? null,
      operations,
      truckVisits,
      pendingDocuments,
      openIssues,
    };
  }

  private async ensurePort(portId: string) {
    const port = await this.prisma.port.findUnique({
      where: { id: portId },
    });

    if (!port) {
      throw new NotFoundException(`Port with id "${portId}" not found`);
    }
  }

  private startOfToday() {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }

  private averageMinutes(
    pairs: Array<{ startedAt: Date | null; endedAt: Date | null }>,
  ) {
    const valid = pairs.filter((pair) => pair.startedAt && pair.endedAt) as Array<{
      startedAt: Date;
      endedAt: Date;
    }>;

    if (valid.length === 0) {
      return 0;
    }

    const total = valid.reduce((sum, pair) => {
      return sum + (pair.endedAt.getTime() - pair.startedAt.getTime()) / 60000;
    }, 0);

    return Number((total / valid.length).toFixed(2));
  }
}
