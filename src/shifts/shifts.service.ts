import { Injectable, NotFoundException } from '@nestjs/common';
import { WebhookEvent } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateShiftDto } from './dto/create-shift.dto';
import { CreateShiftLogDto } from './dto/create-shift-log.dto';
import { CreateHandoverNoteDto } from './dto/create-handover-note.dto';
import { CreateOpenIssueDto } from './dto/create-open-issue.dto';
import { CloseShiftDto } from './dto/close-shift.dto';
import { WebhookDispatcherService } from '../webhooks/webhook-dispatcher.service';

@Injectable()
export class ShiftsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly webhookDispatcher: WebhookDispatcherService,
  ) {}

  async create(dto: CreateShiftDto) {
    await this.ensurePort(dto.portId);

    return this.prisma.shift.create({
      data: {
        portId: dto.portId,
        name: dto.name,
        startAt: new Date(dto.startAt),
        startedBy: dto.startedBy,
      },
    });
  }

  async findAll(portId?: string) {
    return this.prisma.shift.findMany({
      where: {
        portId: portId || undefined,
      },
      include: {
        logs: true,
        handoverNotes: true,
        openIssues: true,
      },
      orderBy: {
        startAt: 'desc',
      },
    });
  }

  async close(id: string, dto: CloseShiftDto) {
    await this.ensureShift(id);

    const shift = await this.prisma.shift.update({
      where: { id },
      data: {
        status: 'CLOSED',
        endAt: new Date(),
        handedOverTo: dto.handedOverTo,
        acceptedBy: dto.acceptedBy,
      },
      include: {
        logs: true,
        handoverNotes: true,
        openIssues: true,
      },
    });

    await this.webhookDispatcher.dispatch(
      WebhookEvent.SHIFT_HANDOVER_COMPLETED,
      shift,
    );

    return shift;
  }

  async createLog(id: string, dto: CreateShiftLogDto) {
    await this.ensureShift(id);

    return this.prisma.shiftLog.create({
      data: {
        shiftId: id,
        category: dto.category,
        note: dto.note,
        createdBy: dto.createdBy,
      },
    });
  }

  async createHandoverNote(id: string, dto: CreateHandoverNoteDto) {
    await this.ensureShift(id);

    return this.prisma.handoverNote.create({
      data: {
        shiftId: id,
        note: dto.note,
        isCritical: dto.isCritical ?? false,
        createdBy: dto.createdBy,
      },
    });
  }

  async createOpenIssue(dto: CreateOpenIssueDto) {
    await this.ensurePort(dto.portId);

    if (dto.shiftId) {
      await this.ensureShift(dto.shiftId);
    }

    return this.prisma.openIssue.create({
      data: {
        portId: dto.portId,
        shiftId: dto.shiftId,
        title: dto.title,
        description: dto.description,
        severity: dto.severity,
        createdBy: dto.createdBy,
      },
    });
  }

  async resolveOpenIssue(id: string, resolvedBy?: string) {
    const issue = await this.prisma.openIssue.findUnique({
      where: { id },
    });

    if (!issue) {
      throw new NotFoundException(`Open issue with id "${id}" not found`);
    }

    return this.prisma.openIssue.update({
      where: { id },
      data: {
        status: 'RESOLVED',
        resolvedBy,
        resolvedAt: new Date(),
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

  private async ensureShift(id: string) {
    const shift = await this.prisma.shift.findUnique({
      where: { id },
    });

    if (!shift) {
      throw new NotFoundException(`Shift with id "${id}" not found`);
    }

    return shift;
  }
}
