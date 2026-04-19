import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, QueueEntryStatus, QueuePriority, WebhookEvent } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateQueueEntryDto } from './dto/create-queue-entry.dto';
import { ReorderQueueEntryDto } from './dto/reorder-queue-entry.dto';
import { CreateQueueRuleDto } from './dto/create-queue-rule.dto';
import { WebhookDispatcherService } from '../webhooks/webhook-dispatcher.service';

@Injectable()
export class QueueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly webhookDispatcher: WebhookDispatcherService,
  ) {}

  async createEntry(dto: CreateQueueEntryDto) {
    await this.ensurePort(dto.portId);

    if (!dto.operationId && !dto.truckVisitId) {
      throw new BadRequestException(
        'operationId or truckVisitId must be provided',
      );
    }

    if (dto.operationId && dto.truckVisitId) {
      throw new BadRequestException(
        'Queue entry can target either an operation or a truck visit, not both',
      );
    }

    if (dto.operationId) {
      const operation = await this.prisma.operation.findUnique({
        where: { id: dto.operationId },
      });

      if (!operation || operation.portId !== dto.portId) {
        throw new BadRequestException(
          'Operation does not belong to the provided port',
        );
      }
    }

    if (dto.truckVisitId) {
      const truckVisit = await this.prisma.truckVisit.findUnique({
        where: { id: dto.truckVisitId },
      });

      if (!truckVisit || truckVisit.portId !== dto.portId) {
        throw new BadRequestException(
          'Truck visit does not belong to the provided port',
        );
      }
    }

    const existing = await this.prisma.queueEntry.findFirst({
      where: {
        status: {
          in: [QueueEntryStatus.ACTIVE, QueueEntryStatus.FROZEN],
        },
        OR: [
          dto.operationId ? { operationId: dto.operationId } : undefined,
          dto.truckVisitId ? { truckVisitId: dto.truckVisitId } : undefined,
        ].filter(Boolean) as Prisma.QueueEntryWhereInput[],
      },
    });

    if (existing) {
      throw new ConflictException('Target is already present in the queue');
    }

    const activeCount = await this.prisma.queueEntry.count({
      where: {
        portId: dto.portId,
        status: {
          in: [QueueEntryStatus.ACTIVE, QueueEntryStatus.FROZEN],
        },
      },
    });

    const entry = await this.prisma.queueEntry.create({
      data: {
        portId: dto.portId,
        operationId: dto.operationId,
        truckVisitId: dto.truckVisitId,
        position: activeCount + 1,
        priority: dto.priority ?? QueuePriority.NORMAL,
        manualOverride: Boolean(dto.overrideReason),
        overrideReason: dto.overrideReason,
      },
      include: {
        operation: true,
        truckVisit: true,
      },
    });

    await this.syncTargetState(entry);
    await this.webhookDispatcher.dispatch(WebhookEvent.QUEUE_POSITION_CHANGED, entry);

    return entry;
  }

  async findAll(portId?: string) {
    return this.prisma.queueEntry.findMany({
      where: {
        portId: portId || undefined,
      },
      include: {
        operation: true,
        truckVisit: true,
        reorderLogs: {
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
      orderBy: [{ portId: 'asc' }, { position: 'asc' }],
    });
  }

  async explainPosition(id: string) {
    const entry = await this.prisma.queueEntry.findUnique({
      where: { id },
      include: {
        operation: true,
        truckVisit: true,
      },
    });

    if (!entry) {
      throw new NotFoundException(`Queue entry with id "${id}" not found`);
    }

    const aheadCount = await this.prisma.queueEntry.count({
      where: {
        portId: entry.portId,
        status: {
          in: [QueueEntryStatus.ACTIVE, QueueEntryStatus.FROZEN],
        },
        position: {
          lt: entry.position,
        },
      },
    });

    const frozenAheadCount = await this.prisma.queueEntry.count({
      where: {
        portId: entry.portId,
        status: QueueEntryStatus.FROZEN,
        position: {
          lt: entry.position,
        },
      },
    });

    return {
      entry,
      explanation: {
        position: entry.position,
        aheadCount,
        frozenAheadCount,
        priority: entry.priority,
        status: entry.status,
      },
    };
  }

  async reorder(id: string, dto: ReorderQueueEntryDto) {
    const target = await this.prisma.queueEntry.findUnique({
      where: { id },
    });

    if (!target) {
      throw new NotFoundException(`Queue entry with id "${id}" not found`);
    }

    const entries = await this.prisma.queueEntry.findMany({
      where: {
        portId: target.portId,
        status: {
          in: [QueueEntryStatus.ACTIVE, QueueEntryStatus.FROZEN],
        },
      },
      orderBy: {
        position: 'asc',
      },
    });

    const withoutTarget = entries.filter((entry) => entry.id !== id);
    const desiredIndex = Math.min(
      Math.max(dto.newPosition - 1, 0),
      withoutTarget.length,
    );
    withoutTarget.splice(desiredIndex, 0, target);

    const updated = await this.prisma.$transaction(async (tx) => {
      for (const [index, entry] of withoutTarget.entries()) {
        await tx.queueEntry.update({
          where: { id: entry.id },
          data: {
            position: index + 1,
            manualOverride: entry.id === id ? true : entry.manualOverride,
            overrideReason: entry.id === id ? dto.reason : entry.overrideReason,
          },
        });
      }

      await tx.queueReorderLog.create({
        data: {
          portId: target.portId,
          queueEntryId: id,
          previousPosition: target.position,
          newPosition: desiredIndex + 1,
          reason: dto.reason,
          changedBy: dto.changedBy,
        },
      });

      return tx.queueEntry.findUnique({
        where: { id },
        include: {
          operation: true,
          truckVisit: true,
          reorderLogs: {
            orderBy: {
              createdAt: 'desc',
            },
          },
        },
      });
    });

    if (updated) {
      await this.webhookDispatcher.dispatch(WebhookEvent.QUEUE_POSITION_CHANGED, updated);
    }

    return updated;
  }

  async freeze(id: string, reason?: string) {
    const entry = await this.ensureEntry(id);

    const updated = await this.prisma.queueEntry.update({
      where: { id },
      data: {
        status: QueueEntryStatus.FROZEN,
        frozenAt: new Date(),
        manualOverride: Boolean(reason) || entry.manualOverride,
        overrideReason: reason ?? entry.overrideReason,
      },
    });

    await this.webhookDispatcher.dispatch(WebhookEvent.QUEUE_POSITION_CHANGED, updated);

    return updated;
  }

  async unfreeze(id: string) {
    await this.ensureEntry(id);

    const updated = await this.prisma.queueEntry.update({
      where: { id },
      data: {
        status: QueueEntryStatus.ACTIVE,
        frozenAt: null,
      },
    });

    await this.webhookDispatcher.dispatch(WebhookEvent.QUEUE_POSITION_CHANGED, updated);

    return updated;
  }

  async complete(id: string) {
    const entry = await this.ensureEntry(id);

    const updated = await this.prisma.queueEntry.update({
      where: { id },
      data: {
        status: QueueEntryStatus.COMPLETED,
        completedAt: new Date(),
      },
    });

    await this.resequence(entry.portId);
    await this.webhookDispatcher.dispatch(WebhookEvent.QUEUE_POSITION_CHANGED, updated);

    return updated;
  }

  async createRule(dto: CreateQueueRuleDto) {
    await this.ensurePort(dto.portId);

    try {
      return await this.prisma.queueRule.create({
        data: {
          portId: dto.portId,
          code: dto.code.trim().toUpperCase(),
          name: dto.name,
          description: dto.description,
          isActive: dto.isActive ?? true,
          freezeQueue: dto.freezeQueue ?? false,
          agingMinutes: dto.agingMinutes,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          `Queue rule with code "${dto.code}" already exists in this port`,
        );
      }

      throw error;
    }
  }

  async findRules(portId?: string) {
    return this.prisma.queueRule.findMany({
      where: {
        portId: portId || undefined,
      },
      orderBy: [{ portId: 'asc' }, { code: 'asc' }],
    });
  }

  async setRuleFreezeState(id: string, freezeQueue: boolean) {
    const rule = await this.prisma.queueRule.findUnique({
      where: { id },
    });

    if (!rule) {
      throw new NotFoundException(`Queue rule with id "${id}" not found`);
    }

    return this.prisma.queueRule.update({
      where: { id },
      data: {
        freezeQueue,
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

  private async ensureEntry(id: string) {
    const entry = await this.prisma.queueEntry.findUnique({
      where: { id },
    });

    if (!entry) {
      throw new NotFoundException(`Queue entry with id "${id}" not found`);
    }

    return entry;
  }

  private async syncTargetState(entry: {
    portId: string;
    operationId: string | null;
    truckVisitId: string | null;
    position: number;
    priority: QueuePriority;
  }) {
    if (entry.operationId) {
      await this.prisma.operation.update({
        where: { id: entry.operationId },
        data: {
          queuePosition: entry.position,
          priority: entry.priority,
        },
      });
    }

    if (entry.truckVisitId) {
      await this.prisma.truckVisit.update({
        where: { id: entry.truckVisitId },
        data: {
          queuePosition: entry.position,
          priority: entry.priority,
        },
      });
    }
  }

  private async resequence(portId: string) {
    const entries = await this.prisma.queueEntry.findMany({
      where: {
        portId,
        status: {
          in: [QueueEntryStatus.ACTIVE, QueueEntryStatus.FROZEN],
        },
      },
      orderBy: {
        position: 'asc',
      },
    });

    for (const [index, entry] of entries.entries()) {
      await this.prisma.queueEntry.update({
        where: { id: entry.id },
        data: {
          position: index + 1,
        },
      });

      await this.syncTargetState({
        portId,
        operationId: entry.operationId,
        truckVisitId: entry.truckVisitId,
        position: index + 1,
        priority: entry.priority,
      });
    }
  }
}
