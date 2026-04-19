import { Injectable, NotFoundException } from '@nestjs/common';
import { WebhookEvent } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateIncidentDto } from './dto/create-incident.dto';
import { ResolveIncidentDto } from './dto/resolve-incident.dto';
import { CreateCorrectiveActionDto } from './dto/create-corrective-action.dto';
import { WebhookDispatcherService } from '../webhooks/webhook-dispatcher.service';

@Injectable()
export class IncidentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly webhookDispatcher: WebhookDispatcherService,
  ) {}

  async create(dto: CreateIncidentDto) {
    await this.ensurePort(dto.portId);

    const incident = await this.prisma.incident.create({
      data: {
        portId: dto.portId,
        type: dto.type,
        severity: dto.severity,
        title: dto.title,
        description: dto.description,
        occurredAt: dto.occurredAt ? new Date(dto.occurredAt) : undefined,
        reportedBy: dto.reportedBy,
      },
    });

    await this.webhookDispatcher.dispatch(WebhookEvent.INCIDENT_CREATED, incident);

    return incident;
  }

  async findAll(portId?: string) {
    return this.prisma.incident.findMany({
      where: {
        portId: portId || undefined,
      },
      include: {
        attachments: true,
        correctiveActions: true,
      },
      orderBy: {
        occurredAt: 'desc',
      },
    });
  }

  async resolve(id: string, dto: ResolveIncidentDto) {
    await this.ensureIncident(id);

    return this.prisma.incident.update({
      where: { id },
      data: {
        status: 'CLOSED',
        closedAt: new Date(),
        closedBy: dto.closedBy,
      },
      include: {
        attachments: true,
        correctiveActions: true,
      },
    });
  }

  async createCorrectiveAction(dto: CreateCorrectiveActionDto) {
    await this.ensureIncident(dto.incidentId);

    return this.prisma.correctiveAction.create({
      data: {
        incidentId: dto.incidentId,
        title: dto.title,
        description: dto.description,
        ownerId: dto.ownerId,
        dueAt: dto.dueAt ? new Date(dto.dueAt) : undefined,
      },
    });
  }

  async listCorrectiveActions(incidentId: string) {
    await this.ensureIncident(incidentId);

    return this.prisma.correctiveAction.findMany({
      where: {
        incidentId,
      },
      orderBy: {
        createdAt: 'desc',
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
  }

  private async ensureIncident(id: string) {
    const incident = await this.prisma.incident.findUnique({
      where: { id },
    });

    if (!incident) {
      throw new NotFoundException(`Incident with id "${id}" not found`);
    }

    return incident;
  }
}
