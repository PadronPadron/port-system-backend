import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../auth/role.enum';
import { RolesGuard } from '../auth/roles.guard';
import { OperationsService } from './operations.service';
import { CreateOperationDto } from './dto/create-operation.dto';
import { UpdateOperationDto } from './dto/update-operation.dto';
import { AssignSlotDto } from './dto/assign-slot.dto';
import { AssignBerthDto } from './dto/assign-berth.dto';
import { FindOperationsDto } from './dto/find-operations.dto';
import { HoldOperationDto } from './dto/hold-operation.dto';
import { CreateOperationDelayDto } from './dto/create-operation-delay.dto';
import { CreateOperationEventDto } from './dto/create-operation-event.dto';

@ApiTags('Operations')
@UseGuards(RolesGuard)
@Controller({
  path: 'operations',
  version: '1',
})
export class OperationsController {
  constructor(private readonly operationsService: OperationsService) {}

  @ApiOperation({ summary: 'Create a new operation' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Post()
  create(@Body() createOperationDto: CreateOperationDto) {
    return this.operationsService.create(createOperationDto);
  }

  @ApiOperation({ summary: 'Assign slot to operation' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch(':id/assign-slot')
  assignSlot(
    @Param('id') id: string,
    @Body() dto: AssignSlotDto,
  ) {
    return this.operationsService.assignSlot(id, dto.slotId);
  }

  @ApiOperation({ summary: 'Assign berth to operation' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch(':id/assign-berth')
  assignBerth(@Param('id') id: string, @Body() dto: AssignBerthDto) {
    return this.operationsService.assignBerth(id, dto.berthId);
  }

  @ApiOperation({ summary: 'Unassign slot from operation' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch(':id/unassign-slot')
  unassignSlot(@Param('id') id: string) {
    return this.operationsService.unassignSlot(id);
  }

  @ApiOperation({ summary: 'Get full dashboard with groups and alerts' })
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
  @Get('dashboard/full')
  getDashboardFull() {
    return this.operationsService.getDashboardFull();
  }

  @ApiOperation({ summary: 'Get dashboard summary' })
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
  @Get('dashboard')
  getDashboard() {
    return this.operationsService.getDashboard();
  }

  @ApiOperation({ summary: 'Get operation audit log' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Get(':id/audit')
  getOperationAuditLogs(@Param('id') id: string) {
    return this.operationsService.getOperationAuditLogs(id);
  }

  @ApiOperation({ summary: 'List operation delays' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.OPERATOR,
    Role.VIEWER,
  )
  @Get(':id/delays')
  getOperationDelays(@Param('id') id: string) {
    return this.operationsService.getOperationDelays(id);
  }

  @ApiOperation({ summary: 'Register operation delay' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.OPERATOR)
  @Post(':id/delays')
  createOperationDelay(
    @Param('id') id: string,
    @Body() dto: CreateOperationDelayDto,
  ) {
    return this.operationsService.createOperationDelay(id, dto);
  }

  @ApiOperation({ summary: 'List operation events timeline' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.OPERATOR,
    Role.VIEWER,
  )
  @Get(':id/events')
  getOperationEvents(@Param('id') id: string) {
    return this.operationsService.getOperationEvents(id);
  }

  @ApiOperation({ summary: 'Register operation event' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.OPERATOR)
  @Post(':id/events')
  createOperationEvent(
    @Param('id') id: string,
    @Body() dto: CreateOperationEventDto,
  ) {
    return this.operationsService.createOperationEvent(id, dto);
  }

  @ApiOperation({ summary: 'List operations with optional filters' })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'transportType', required: false, enum: ['BARGE', 'TRUCK'] })
  @ApiQuery({ name: 'bargeNumber', required: false })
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
  @Get()
  findAll(@Query() query: FindOperationsDto) {
    return this.operationsService.findAll({
      status: query.status,
      transportType: query.transportType,
      bargeNumber: query.bargeNumber,
    });
  }

  @ApiOperation({ summary: 'List operations awaiting arrival' })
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
  @Get('awaiting-arrival')
  findAwaitingArrival() {
    return this.operationsService.findAwaitingArrival();
  }

  @ApiOperation({ summary: 'List operations awaiting readiness' })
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
  @Get('awaiting-readiness')
  findAwaitingReadiness() {
    return this.operationsService.findAwaitingReadiness();
  }

  @ApiOperation({ summary: 'List operations ready for queue' })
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
  @Get('ready-for-queue')
  findReadyForQueue() {
    return this.operationsService.findReadyForQueue();
  }

  @ApiOperation({ summary: 'List operations in progress' })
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
  @Get('in-progress')
  findInProgress() {
    return this.operationsService.findInProgress();
  }

  @ApiOperation({ summary: 'List completed operations' })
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
  @Get('completed')
  findCompleted() {
    return this.operationsService.findCompleted();
  }

  @ApiOperation({ summary: 'List operations on hold' })
  @Roles(
    Role.ADMIN,
    Role.DISPATCHER,
    Role.WAREHOUSE,
    Role.DOCUMENTS,
    Role.VIEWER,
  )
  @Get('on-hold')
  findOnHold() {
    return this.operationsService.findOnHold();
  }

  @ApiOperation({ summary: 'Update operation planning fields' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch(':id')
  updateOperation(@Param('id') id: string, @Body() dto: UpdateOperationDto) {
    return this.operationsService.updateOperation(id, dto);
  }

  @ApiOperation({ summary: 'Mark cargo as ready at operation level' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.WAREHOUSE)
  @Patch(':id/cargo-ready')
  markCargoReady(@Param('id') id: string) {
    return this.operationsService.markCargoReady(id);
  }

  @ApiOperation({ summary: 'Mark documents as ready at operation level' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DOCUMENTS)
  @Patch(':id/documents-ready')
  markDocumentsReady(@Param('id') id: string) {
    return this.operationsService.markDocumentsReady(id);
  }

  @ApiOperation({ summary: 'Mark operation as arrived' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.OPERATOR, Role.GATE_OPERATOR)
  @Patch(':id/arrived')
  markArrived(@Param('id') id: string) {
    return this.operationsService.markArrived(id);
  }

  @ApiOperation({ summary: 'Move operation into active berth queue' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch(':id/queue')
  queueOperation(@Param('id') id: string) {
    return this.operationsService.queueOperation(id);
  }

  @ApiOperation({ summary: 'Mark barge as physically at berth' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.OPERATOR)
  @Patch(':id/at-berth')
  markAtBerth(@Param('id') id: string) {
    return this.operationsService.markAtBerth(id);
  }

  @ApiOperation({ summary: 'Start operation' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.OPERATOR, Role.GATE_OPERATOR)
  @Patch(':id/start')
  startOperation(@Param('id') id: string) {
    return this.operationsService.startOperation(id);
  }

  @ApiOperation({ summary: 'Complete operation' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.OPERATOR, Role.GATE_OPERATOR)
  @Patch(':id/complete')
  completeOperation(@Param('id') id: string) {
    return this.operationsService.completeOperation(id);
  }

  @ApiOperation({ summary: 'Pause operation' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.OPERATOR, Role.GATE_OPERATOR)
  @Patch(':id/hold')
  holdOperation(@Param('id') id: string, @Body() dto: HoldOperationDto) {
    return this.operationsService.holdOperation(id, dto);
  }

  @ApiOperation({ summary: 'Resume paused operation' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.OPERATOR, Role.GATE_OPERATOR)
  @Patch(':id/resume')
  resumeOperation(@Param('id') id: string) {
    return this.operationsService.resumeOperation(id);
  }

  @ApiOperation({ summary: 'Mark completed operation as departed' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.OPERATOR)
  @Patch(':id/depart')
  departOperation(@Param('id') id: string) {
    return this.operationsService.departOperation(id);
  }

  @ApiOperation({ summary: 'Get operation with related details and summaries' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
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
  @Get(':id/full')
  findOneFull(@Param('id') id: string) {
    return this.operationsService.findOneFull(id);
  }

  @ApiOperation({ summary: 'Get operation by ID' })
  @ApiParam({ name: 'id', description: 'Operation ID' })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.operationsService.findOne(id);
  }
}
