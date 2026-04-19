import { Injectable } from '@nestjs/common';
import { ActorType, AuditAction, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async logOperationEvent(params: {
    operationId: string;
    action: AuditAction;
    actorType?: ActorType;
    actorId?: string;
    message?: string;
    metadata?: Prisma.InputJsonValue;
  }) {
    const {
      operationId,
      action,
      actorType = 'SYSTEM',
      actorId,
      message,
      metadata,
    } = params;

    return this.prisma.auditLog.create({
      data: {
        operationId,
        action,
        actorType,
        actorId,
        message,
        metadata,
      },
    });
  }
}