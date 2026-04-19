import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../auth/role.enum';
import { RolesGuard } from '../auth/roles.guard';
import { WarehouseService } from './warehouse.service';
import { CreateCargoItemDto } from './dto/create-cargo-item.dto';
import { CreateCargoMovementDto } from './dto/create-cargo-movement.dto';
import { CreateCargoQualityCheckDto } from './dto/create-cargo-quality-check.dto';
import { CreateCargoReadinessCheckDto } from './dto/create-cargo-readiness-check.dto';
import { CreateInventoryLotDto } from './dto/create-inventory-lot.dto';
import { CreateStockLocationDto } from './dto/create-stock-location.dto';
import { ReviewCargoItemDto } from './dto/review-cargo-item.dto';
import { UpdateCargoItemDto } from './dto/update-cargo-item.dto';

@ApiTags('Warehouse')
@UseGuards(RolesGuard)
@Controller({
  path: 'warehouse',
  version: '1',
})
export class WarehouseController {
  constructor(private readonly warehouseService: WarehouseService) {}

  @ApiOperation({ summary: 'Add cargo item to operation' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.WAREHOUSE)
  @Post('cargo-items')
  create(@Body() dto: CreateCargoItemDto) {
    return this.warehouseService.create(dto);
  }

  @ApiOperation({ summary: 'Get cargo types' })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.OPERATOR,
    Role.GATE_OPERATOR,
    Role.WAREHOUSE,
    Role.DOCUMENTS,
    Role.VIEWER,
  )
  @Get('cargo-types')
  findCargoTypes() {
    return this.warehouseService.findCargoTypes();
  }

  @ApiOperation({ summary: 'Create stock location' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.WAREHOUSE)
  @Post('stock-locations')
  createStockLocation(@Body() dto: CreateStockLocationDto) {
    return this.warehouseService.createStockLocation(dto);
  }

  @ApiOperation({ summary: 'List stock locations' })
  @Get('stock-locations/:portId')
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.WAREHOUSE,
    Role.VIEWER,
  )
  findStockLocations(@Param('portId') portId: string) {
    return this.warehouseService.findStockLocations(portId);
  }

  @ApiOperation({ summary: 'Create inventory lot' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.WAREHOUSE)
  @Post('inventory-lots')
  createInventoryLot(@Body() dto: CreateInventoryLotDto) {
    return this.warehouseService.createInventoryLot(dto);
  }

  @ApiOperation({ summary: 'List inventory lots' })
  @Get('inventory-lots/:portId')
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.WAREHOUSE,
    Role.VIEWER,
  )
  findInventoryLots(@Param('portId') portId: string) {
    return this.warehouseService.findInventoryLots(portId);
  }

  @ApiOperation({ summary: 'Create cargo readiness check' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.WAREHOUSE)
  @Post('readiness-checks')
  createCargoReadinessCheck(@Body() dto: CreateCargoReadinessCheckDto) {
    return this.warehouseService.createCargoReadinessCheck(dto);
  }

  @ApiOperation({ summary: 'Create cargo quality check' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.WAREHOUSE)
  @Post('quality-checks')
  createCargoQualityCheck(@Body() dto: CreateCargoQualityCheckDto) {
    return this.warehouseService.createCargoQualityCheck(dto);
  }

  @ApiOperation({ summary: 'Create cargo movement' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.WAREHOUSE)
  @Post('movements')
  createCargoMovement(@Body() dto: CreateCargoMovementDto) {
    return this.warehouseService.createCargoMovement(dto);
  }

  @ApiOperation({ summary: 'List cargo movements' })
  @Get('movements/:portId')
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.WAREHOUSE,
    Role.VIEWER,
  )
  findCargoMovements(@Param('portId') portId: string) {
    return this.warehouseService.findCargoMovements(portId);
  }

  @ApiOperation({ summary: 'List cargo items for operation' })
  @ApiParam({ name: 'operationId', description: 'Operation ID' })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.OPERATOR,
    Role.GATE_OPERATOR,
    Role.WAREHOUSE,
    Role.DOCUMENTS,
    Role.VIEWER,
  )
  @Get('operation/:operationId')
  findByOperation(@Param('operationId') operationId: string) {
    return this.warehouseService.findByOperation(operationId);
  }

  @ApiOperation({ summary: 'Get cargo summary for operation' })
  @ApiParam({ name: 'operationId', description: 'Operation ID' })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.OPERATOR,
    Role.GATE_OPERATOR,
    Role.WAREHOUSE,
    Role.DOCUMENTS,
    Role.VIEWER,
  )
  @Get('operation/:operationId/summary')
  getOperationCargoSummary(@Param('operationId') operationId: string) {
    return this.warehouseService.getOperationCargoSummary(operationId);
  }

  @ApiOperation({ summary: 'Review cargo item' })
  @ApiParam({ name: 'cargoItemId', description: 'Cargo item ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.WAREHOUSE)
  @Patch('cargo-items/:cargoItemId/review')
  reviewCargoItem(
    @Param('cargoItemId') cargoItemId: string,
    @Body() dto: ReviewCargoItemDto,
  ) {
    return this.warehouseService.reviewCargoItem(cargoItemId, dto);
  }

  @ApiOperation({ summary: 'Update cargo item' })
  @ApiParam({ name: 'cargoItemId', description: 'Cargo item ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.WAREHOUSE)
  @Patch('cargo-items/:cargoItemId')
  updateCargoItem(
    @Param('cargoItemId') cargoItemId: string,
    @Body() dto: UpdateCargoItemDto,
  ) {
    return this.warehouseService.updateCargoItem(cargoItemId, dto);
  }

  @ApiOperation({ summary: 'Delete cargo item' })
  @ApiParam({ name: 'cargoItemId', description: 'Cargo item ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.WAREHOUSE)
  @Patch('cargo-items/:cargoItemId/delete')
  deleteCargoItem(@Param('cargoItemId') cargoItemId: string) {
    return this.warehouseService.deleteCargoItem(cargoItemId);
  }

  @ApiOperation({ summary: 'Reopen cargo item back to pending' })
  @ApiParam({ name: 'cargoItemId', description: 'Cargo item ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.WAREHOUSE)
  @Patch('cargo-items/:cargoItemId/reopen')
  reopenCargoItem(@Param('cargoItemId') cargoItemId: string) {
    return this.warehouseService.reopenCargoItem(cargoItemId);
  }
}
