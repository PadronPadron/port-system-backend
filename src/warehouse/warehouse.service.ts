import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CargoMovementType, CargoQualityStatus, Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { resolveOperationStatus } from '../operations/operation-status.util';
import { CreateCargoItemDto } from './dto/create-cargo-item.dto';
import { ReviewCargoItemDto } from './dto/review-cargo-item.dto';
import { UpdateCargoItemDto } from './dto/update-cargo-item.dto';
import { CreateStockLocationDto } from './dto/create-stock-location.dto';
import { CreateInventoryLotDto } from './dto/create-inventory-lot.dto';
import { CreateCargoReadinessCheckDto } from './dto/create-cargo-readiness-check.dto';
import { CreateCargoQualityCheckDto } from './dto/create-cargo-quality-check.dto';
import { CreateCargoMovementDto } from './dto/create-cargo-movement.dto';

@Injectable()
export class WarehouseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private async recalculateOperationCargoStatus(operationId: string) {
    const cargoItems = await this.prisma.operationCargoItem.findMany({
      where: { operationId },
    });

    const hasAtLeastOneCargoItem = cargoItems.length > 0;

    const allReady =
      hasAtLeastOneCargoItem &&
      cargoItems.every((item) => item.status === 'READY');

    const nextCargoStatus = allReady ? 'READY' : 'PENDING';

    const operation = await this.prisma.operation.findUnique({
      where: { id: operationId },
    });

    if (!operation) {
      throw new NotFoundException(`Operation with id "${operationId}" not found`);
    }

    const nextOperationStatus = resolveOperationStatus({
      arrivalStatus: operation.arrivalStatus,
      cargoStatus: nextCargoStatus,
      documentsStatus: operation.documentsStatus,
      currentStatus: operation.status,
    });

    await this.prisma.operation.update({
      where: { id: operationId },
      data: {
        cargoStatus: nextCargoStatus,
        status: nextOperationStatus,
      },
    });
  }

  async create(dto: CreateCargoItemDto) {
    const operation = await this.prisma.operation.findUnique({
      where: { id: dto.operationId },
    });

    if (!operation) {
      throw new NotFoundException(
        `Operation with id "${dto.operationId}" not found`,
      );
    }

    const cargoType = await this.prisma.cargoType.findUnique({
      where: { id: dto.cargoTypeId },
    });

    if (!cargoType) {
      throw new NotFoundException(
        `CargoType with id "${dto.cargoTypeId}" not found`,
      );
    }

    const item = await this.prisma.operationCargoItem.create({
      data: {
        operationId: dto.operationId,
        cargoTypeId: dto.cargoTypeId,
        title: dto.title,
        quantity: dto.quantity ? dto.quantity : undefined,
        unit: dto.unit,
        comment: dto.comment,
      },
      include: {
        cargoType: true,
      },
    });

    await this.recalculateOperationCargoStatus(dto.operationId);

    await this.auditService.logOperationEvent({
      operationId: dto.operationId,
      action: 'OPERATION_UPDATED',
      message: 'Cargo item added to operation',
      metadata: {
        cargoItemId: item.id,
        cargoTypeId: item.cargoTypeId,
        title: item.title,
      },
    });

    return item;
  }

  async findCargoTypes() {
    return this.prisma.cargoType.findMany({
      where: {
        isActive: true,
      },
      orderBy: {
        name: 'asc',
      },
    });
  }

  async createStockLocation(dto: CreateStockLocationDto) {
    await this.ensurePortExists(dto.portId);

    try {
      return await this.prisma.stockLocation.create({
        data: {
          portId: dto.portId,
          code: dto.code.trim().toUpperCase(),
          name: dto.name,
          description: dto.description,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          `Stock location with code "${dto.code}" already exists in this port`,
        );
      }

      throw error;
    }
  }

  async findStockLocations(portId?: string) {
    return this.prisma.stockLocation.findMany({
      where: {
        portId: portId || undefined,
      },
      orderBy: [{ portId: 'asc' }, { code: 'asc' }],
    });
  }

  async createInventoryLot(dto: CreateInventoryLotDto) {
    await this.ensurePortExists(dto.portId);
    await this.ensureCargoTypeExists(dto.cargoTypeId);
    await this.ensureStockLocationExists(dto.stockLocationId, dto.portId);

    if (dto.operationId) {
      await this.ensureOperationExists(dto.operationId);
    }

    try {
      return await this.prisma.inventoryLot.create({
        data: {
          portId: dto.portId,
          cargoTypeId: dto.cargoTypeId,
          stockLocationId: dto.stockLocationId,
          operationId: dto.operationId,
          lotCode: dto.lotCode.trim().toUpperCase(),
          quantity: new Prisma.Decimal(dto.quantity),
          availableQuantity: new Prisma.Decimal(dto.quantity),
          unit: dto.unit,
        },
        include: {
          cargoType: true,
          stockLocation: true,
          operation: true,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          `Inventory lot with code "${dto.lotCode}" already exists in this port`,
        );
      }

      throw error;
    }
  }

  async findInventoryLots(portId?: string) {
    return this.prisma.inventoryLot.findMany({
      where: {
        portId: portId || undefined,
      },
      include: {
        cargoType: true,
        stockLocation: true,
        operation: true,
      },
      orderBy: [{ portId: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createCargoReadinessCheck(dto: CreateCargoReadinessCheckDto) {
    const lot = await this.ensureInventoryLotExists(dto.inventoryLotId);

    if (dto.operationId) {
      await this.ensureOperationExists(dto.operationId);
    }

    const check = await this.prisma.cargoReadinessCheck.create({
      data: {
        portId: lot.portId,
        inventoryLotId: dto.inventoryLotId,
        operationId: dto.operationId,
        status: dto.status,
        note: dto.note,
        checkedBy: dto.checkedBy,
      },
      include: {
        inventoryLot: true,
        operation: true,
      },
    });

    if (dto.operationId && dto.status === 'READY') {
      const operation = await this.prisma.operation.findUnique({
        where: { id: dto.operationId },
      });

      if (operation) {
        await this.prisma.operation.update({
        where: { id: dto.operationId },
        data: {
          cargoStatus: 'READY',
          status: resolveOperationStatus({
            arrivalStatus: operation.arrivalStatus,
            cargoStatus: 'READY',
            documentsStatus: operation.documentsStatus,
            hasAssignedBerthOrSlot: Boolean(operation.berthId || operation.slotId),
            currentStatus: operation.status,
          }),
        },
        });
      }
    }

    return check;
  }

  async createCargoQualityCheck(dto: CreateCargoQualityCheckDto) {
    const lot = await this.ensureInventoryLotExists(dto.inventoryLotId);

    const check = await this.prisma.cargoQualityCheck.create({
      data: {
        portId: lot.portId,
        inventoryLotId: dto.inventoryLotId,
        status: dto.status,
        note: dto.note,
        checkedBy: dto.checkedBy,
      },
      include: {
        inventoryLot: true,
      },
    });

    const nextLotStatus =
      dto.status === CargoQualityStatus.PASSED
        ? 'AVAILABLE'
        : dto.status === CargoQualityStatus.HOLD
          ? 'QUALITY_HOLD'
          : dto.status === CargoQualityStatus.FAILED
            ? 'BLOCKED'
            : lot.status;

    await this.prisma.inventoryLot.update({
      where: { id: dto.inventoryLotId },
      data: {
        qualityStatus: dto.status,
        status: nextLotStatus,
      },
    });

    return check;
  }

  async createCargoMovement(dto: CreateCargoMovementDto) {
    const lot = await this.ensureInventoryLotExists(dto.inventoryLotId);
    const quantity = new Prisma.Decimal(dto.quantity);

    if (dto.operationId) {
      await this.ensureOperationExists(dto.operationId);
    }

    if (dto.fromLocationId) {
      await this.ensureStockLocationExists(dto.fromLocationId, lot.portId);
    }

    if (dto.toLocationId) {
      await this.ensureStockLocationExists(dto.toLocationId, lot.portId);
    }

    return this.prisma.$transaction(async (tx) => {
      const movement = await tx.cargoMovement.create({
        data: {
          portId: lot.portId,
          inventoryLotId: dto.inventoryLotId,
          operationId: dto.operationId,
          type: dto.type,
          quantity,
          fromLocationId: dto.fromLocationId,
          toLocationId: dto.toLocationId,
          note: dto.note,
          createdBy: dto.createdBy,
        },
      });

      const nextData: Record<string, any> = {};

      if (dto.type === CargoMovementType.RESERVE) {
        nextData.reservedQuantity = lot.reservedQuantity.plus(quantity);
        nextData.availableQuantity = lot.availableQuantity.minus(quantity);
        nextData.status = 'RESERVED';
      } else if (dto.type === CargoMovementType.RELEASE) {
        nextData.reservedQuantity = lot.reservedQuantity.minus(quantity);
        nextData.availableQuantity = lot.availableQuantity.plus(quantity);
        nextData.status =
          lot.reservedQuantity.minus(quantity).greaterThan(0) ? 'RESERVED' : 'AVAILABLE';
      } else if (dto.type === CargoMovementType.LOAD_OUT) {
        nextData.quantity = lot.quantity.minus(quantity);
        nextData.availableQuantity = lot.availableQuantity.minus(quantity);
        nextData.status =
          lot.quantity.minus(quantity).lessThanOrEqualTo(0) ? 'CONSUMED' : lot.status;
      } else if (dto.type === CargoMovementType.TRANSFER && dto.toLocationId) {
        nextData.stockLocationId = dto.toLocationId;
      }

      await tx.inventoryLot.update({
        where: { id: dto.inventoryLotId },
        data: nextData,
      });

      return movement;
    });
  }

  async findCargoMovements(portId?: string, inventoryLotId?: string) {
    return this.prisma.cargoMovement.findMany({
      where: {
        portId: portId || undefined,
        inventoryLotId: inventoryLotId || undefined,
      },
      include: {
        inventoryLot: true,
        operation: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findByOperation(operationId: string) {
    await this.ensureOperationExists(operationId);

    return this.prisma.operationCargoItem.findMany({
      where: {
        operationId,
      },
      include: {
        cargoType: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });
  }

  async reviewCargoItem(cargoItemId: string, dto: ReviewCargoItemDto) {
    const existing = await this.prisma.operationCargoItem.findUnique({
      where: { id: cargoItemId },
    });

    if (!existing) {
      throw new NotFoundException(`Cargo item with id "${cargoItemId}" not found`);
    }

    const updated = await this.prisma.operationCargoItem.update({
      where: { id: cargoItemId },
      data: {
        status: dto.status,
        comment: dto.comment ?? existing.comment,
        readyAt: dto.status === 'READY' ? new Date() : null,
      },
      include: {
        cargoType: true,
      },
    });

    await this.recalculateOperationCargoStatus(updated.operationId);

    await this.auditService.logOperationEvent({
      operationId: updated.operationId,
      action: 'OPERATION_UPDATED',
      message: `Cargo item status changed to ${dto.status}`,
      metadata: {
        cargoItemId: updated.id,
        status: updated.status,
        readyAt: updated.readyAt?.toISOString() ?? null,
      },
    });

    return updated;
  }

  private async ensureOperationExists(operationId: string) {
    const operation = await this.prisma.operation.findUnique({
      where: { id: operationId },
    });

    if (!operation) {
      throw new NotFoundException(`Operation with id "${operationId}" not found`);
    }
  }

  async getOperationCargoSummary(operationId: string) {
    await this.ensureOperationExists(operationId);

    const cargoItems = await this.prisma.operationCargoItem.findMany({
      where: { operationId },
      include: {
        cargoType: true,
      },
    });

    const readyCount = cargoItems.filter((item) => item.status === 'READY').length;
    const pendingCount = cargoItems.filter(
      (item) => item.status === 'PENDING',
    ).length;

    return {
      total: cargoItems.length,
      readyCount,
      pendingCount,
      allReady: cargoItems.length > 0 && pendingCount === 0,
      items: cargoItems,
    };
  }

  async updateCargoItem(cargoItemId: string, dto: UpdateCargoItemDto) {
    const existing = await this.prisma.operationCargoItem.findUnique({
      where: { id: cargoItemId },
    });

    if (!existing) {
      throw new NotFoundException(`Cargo item with id "${cargoItemId}" not found`);
    }

    if (existing.status === 'READY') {
      throw new BadRequestException(
        'READY cargo item must be returned to PENDING before editing',
      );
    }

    if (dto.cargoTypeId) {
      const cargoType = await this.prisma.cargoType.findUnique({
        where: { id: dto.cargoTypeId },
      });

      if (!cargoType) {
        throw new NotFoundException(
          `CargoType with id "${dto.cargoTypeId}" not found`,
        );
      }
    }

    const updated = await this.prisma.operationCargoItem.update({
      where: { id: cargoItemId },
      data: {
        cargoTypeId: dto.cargoTypeId ?? undefined,
        title: dto.title ?? undefined,
        quantity: dto.quantity ?? undefined,
        unit: dto.unit ?? undefined,
        comment: dto.comment ?? undefined,
      },
      include: {
        cargoType: true,
      },
    });

    await this.recalculateOperationCargoStatus(updated.operationId);

    await this.auditService.logOperationEvent({
      operationId: updated.operationId,
      action: 'OPERATION_UPDATED',
      message: 'Cargo item updated',
      metadata: {
        cargoItemId: updated.id,
        status: updated.status,
      },
    });

    return updated;
  }

  async deleteCargoItem(cargoItemId: string) {
    const existing = await this.prisma.operationCargoItem.findUnique({
      where: { id: cargoItemId },
    });

    if (!existing) {
      throw new NotFoundException(`Cargo item with id "${cargoItemId}" not found`);
    }

    if (existing.status === 'READY') {
      throw new BadRequestException(
        'READY cargo item must be returned to PENDING before deletion',
      );
    }

    const operationId = existing.operationId;

    await this.prisma.operationCargoItem.delete({
      where: { id: cargoItemId },
    });

    await this.recalculateOperationCargoStatus(operationId);

    await this.auditService.logOperationEvent({
      operationId,
      action: 'OPERATION_UPDATED',
      message: 'Cargo item deleted',
      metadata: {
        cargoItemId,
      },
    });

    return { success: true };
  }

  async reopenCargoItem(cargoItemId: string) {
    const existing = await this.prisma.operationCargoItem.findUnique({
      where: { id: cargoItemId },
    });

    if (!existing) {
      throw new NotFoundException(`Cargo item with id "${cargoItemId}" not found`);
    }

    const updated = await this.prisma.operationCargoItem.update({
      where: { id: cargoItemId },
      data: {
        status: 'PENDING',
        readyAt: null,
      },
      include: {
        cargoType: true,
      },
    });

    await this.recalculateOperationCargoStatus(updated.operationId);

    await this.auditService.logOperationEvent({
      operationId: updated.operationId,
      action: 'OPERATION_UPDATED',
      message: 'Cargo item returned to pending',
      metadata: {
        cargoItemId: updated.id,
        status: updated.status,
      },
    });

    return updated;
  }

  private async ensurePortExists(portId: string) {
    const port = await this.prisma.port.findUnique({
      where: { id: portId },
    });

    if (!port) {
      throw new NotFoundException(`Port with id "${portId}" not found`);
    }
  }

  private async ensureCargoTypeExists(cargoTypeId: string) {
    const cargoType = await this.prisma.cargoType.findUnique({
      where: { id: cargoTypeId },
    });

    if (!cargoType) {
      throw new NotFoundException(
        `CargoType with id "${cargoTypeId}" not found`,
      );
    }

    return cargoType;
  }

  private async ensureInventoryLotExists(id: string) {
    const lot = await this.prisma.inventoryLot.findUnique({
      where: { id },
    });

    if (!lot) {
      throw new NotFoundException(`Inventory lot with id "${id}" not found`);
    }

    return lot;
  }

  private async ensureStockLocationExists(id: string, portId: string) {
    const location = await this.prisma.stockLocation.findUnique({
      where: { id },
    });

    if (!location || location.portId !== portId) {
      throw new NotFoundException(
        `Stock location with id "${id}" not found in the selected port`,
      );
    }

    return location;
  }
}
