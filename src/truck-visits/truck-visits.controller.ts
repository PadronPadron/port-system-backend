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
import { ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Role } from '../auth/role.enum';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AssignSlotDto } from './dto/assign-slot.dto';
import { CreateGateCheckpointEventDto } from './dto/create-gate-checkpoint-event.dto';
import { CreateSealCheckDto } from './dto/create-seal-check.dto';
import { CreateTruckVisitDto } from './dto/create-truck-visit.dto';
import { CreateVehicleInspectionDto } from './dto/create-vehicle-inspection.dto';
import { CreateWeighbridgeTicketDto } from './dto/create-weighbridge-ticket.dto';
import { FindTruckVisitsDto } from './dto/find-truck-visits.dto';
import { TruckVisitsService } from './truck-visits.service';

@ApiTags('Truck Visits')
@UseGuards(RolesGuard)
@Controller({
  path: 'truck-visits',
  version: '1',
})
export class TruckVisitsController {
  constructor(private readonly truckVisitsService: TruckVisitsService) {}

  @ApiOperation({ summary: 'Create a truck visit' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.OPERATOR)
  @Post()
  create(@Body() dto: CreateTruckVisitDto) {
    return this.truckVisitsService.create(dto);
  }

  @ApiOperation({ summary: 'List truck visits' })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'clientId', required: false })
  @ApiQuery({ name: 'slotId', required: false })
  @ApiQuery({ name: 'truckNumber', required: false })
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
  findAll(@Query() query: FindTruckVisitsDto) {
    return this.truckVisitsService.findAll(query);
  }

  @ApiOperation({ summary: 'Get truck visit by ID' })
  @ApiParam({ name: 'id', description: 'Truck visit ID' })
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
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.truckVisitsService.findOne(id);
  }

  @ApiOperation({ summary: 'Assign slot to truck visit' })
  @ApiParam({ name: 'id', description: 'Truck visit ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch(':id/assign-slot')
  assignSlot(@Param('id') id: string, @Body() dto: AssignSlotDto) {
    return this.truckVisitsService.assignSlot(id, dto);
  }

  @ApiOperation({ summary: 'Unassign slot from truck visit' })
  @ApiParam({ name: 'id', description: 'Truck visit ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch(':id/unassign-slot')
  unassignSlot(@Param('id') id: string) {
    return this.truckVisitsService.unassignSlot(id);
  }

  @ApiOperation({ summary: 'Mark truck visit as arrived' })
  @ApiParam({ name: 'id', description: 'Truck visit ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.OPERATOR, Role.GATE_OPERATOR)
  @Patch(':id/arrived')
  markArrived(@Param('id') id: string) {
    return this.truckVisitsService.markArrived(id);
  }

  @ApiOperation({ summary: 'Approve truck visit request' })
  @ApiParam({ name: 'id', description: 'Truck visit ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch(':id/approve')
  approve(@Param('id') id: string) {
    return this.truckVisitsService.approve(id);
  }

  @ApiOperation({ summary: 'Move truck visit to precheck pending' })
  @ApiParam({ name: 'id', description: 'Truck visit ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.GATE_OPERATOR)
  @Patch(':id/precheck-pending')
  markPrecheckPending(@Param('id') id: string) {
    return this.truckVisitsService.markPrecheckPending(id);
  }

  @ApiOperation({ summary: 'Mark truck visit as at gate' })
  @ApiParam({ name: 'id', description: 'Truck visit ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.OPERATOR, Role.GATE_OPERATOR)
  @Patch(':id/at-gate')
  markAtGate(@Param('id') id: string) {
    return this.truckVisitsService.markAtGate(id);
  }

  @ApiOperation({ summary: 'Create gate checkpoint event' })
  @ApiParam({ name: 'id', description: 'Truck visit ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.GATE_OPERATOR)
  @Post(':id/gate-events')
  createGateCheckpointEvent(
    @Param('id') id: string,
    @Body() dto: CreateGateCheckpointEventDto,
  ) {
    return this.truckVisitsService.createGateCheckpointEvent(id, dto);
  }

  @ApiOperation({ summary: 'List gate checkpoint events' })
  @ApiParam({ name: 'id', description: 'Truck visit ID' })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.GATE_OPERATOR,
    Role.VIEWER,
  )
  @Get(':id/gate-events')
  listGateEvents(@Param('id') id: string) {
    return this.truckVisitsService.listGateEvents(id);
  }

  @ApiOperation({ summary: 'Run vehicle/security inspection' })
  @ApiParam({ name: 'id', description: 'Truck visit ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.GATE_OPERATOR)
  @Post(':id/vehicle-inspections')
  createVehicleInspection(
    @Param('id') id: string,
    @Body() dto: CreateVehicleInspectionDto,
  ) {
    return this.truckVisitsService.runSecurityCheck(id, dto);
  }

  @ApiOperation({ summary: 'List vehicle inspections' })
  @ApiParam({ name: 'id', description: 'Truck visit ID' })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.GATE_OPERATOR,
    Role.VIEWER,
  )
  @Get(':id/vehicle-inspections')
  listVehicleInspections(@Param('id') id: string) {
    return this.truckVisitsService.listVehicleInspections(id);
  }

  @ApiOperation({ summary: 'Create weighbridge ticket' })
  @ApiParam({ name: 'id', description: 'Truck visit ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.GATE_OPERATOR)
  @Post(':id/weighbridge-tickets')
  createWeighbridgeTicket(
    @Param('id') id: string,
    @Body() dto: CreateWeighbridgeTicketDto,
  ) {
    return this.truckVisitsService.createWeighbridgeTicket(id, dto);
  }

  @ApiOperation({ summary: 'List weighbridge tickets' })
  @ApiParam({ name: 'id', description: 'Truck visit ID' })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.GATE_OPERATOR,
    Role.VIEWER,
  )
  @Get(':id/weighbridge-tickets')
  listWeighbridgeTickets(@Param('id') id: string) {
    return this.truckVisitsService.listWeighbridgeTickets(id);
  }

  @ApiOperation({ summary: 'Mark truck visit ready for loading' })
  @ApiParam({ name: 'id', description: 'Truck visit ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.GATE_OPERATOR)
  @Patch(':id/ready-for-loading')
  markReadyForLoading(@Param('id') id: string) {
    return this.truckVisitsService.markReadyForLoading(id);
  }

  @ApiOperation({ summary: 'Create seal check' })
  @ApiParam({ name: 'id', description: 'Truck visit ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.GATE_OPERATOR)
  @Post(':id/seal-checks')
  createSealCheck(
    @Param('id') id: string,
    @Body() dto: CreateSealCheckDto,
  ) {
    return this.truckVisitsService.createSealCheck(id, dto);
  }

  @ApiOperation({ summary: 'List seal checks' })
  @ApiParam({ name: 'id', description: 'Truck visit ID' })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.GATE_OPERATOR,
    Role.VIEWER,
  )
  @Get(':id/seal-checks')
  listSealChecks(@Param('id') id: string) {
    return this.truckVisitsService.listSealChecks(id);
  }

  @ApiOperation({ summary: 'Start loading for truck visit' })
  @ApiParam({ name: 'id', description: 'Truck visit ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.OPERATOR, Role.GATE_OPERATOR)
  @Patch(':id/start-loading')
  startLoading(@Param('id') id: string) {
    return this.truckVisitsService.startLoading(id);
  }

  @ApiOperation({ summary: 'Complete truck visit' })
  @ApiParam({ name: 'id', description: 'Truck visit ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.OPERATOR, Role.GATE_OPERATOR)
  @Patch(':id/complete')
  complete(@Param('id') id: string) {
    return this.truckVisitsService.complete(id);
  }

  @ApiOperation({ summary: 'Cancel truck visit' })
  @ApiParam({ name: 'id', description: 'Truck visit ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch(':id/cancel')
  cancel(@Param('id') id: string) {
    return this.truckVisitsService.cancel(id);
  }
}
