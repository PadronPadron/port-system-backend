import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '../auth/role.enum';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AlertsService } from './alerts.service';
import { CreateAlertDto } from './dto/create-alert.dto';
import { ResolveAlertDto } from './dto/resolve-alert.dto';
import { FindAlertsDto } from './dto/find-alerts.dto';

@ApiTags('Alerts')
@UseGuards(RolesGuard)
@Controller({
  path: 'alerts',
  version: '1',
})
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @ApiOperation({ summary: 'Create alert' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Post()
  create(@Body() dto: CreateAlertDto) {
    return this.alertsService.create(dto);
  }

  @ApiOperation({ summary: 'List alerts' })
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
  findAll(@Query() query: FindAlertsDto) {
    return this.alertsService.findAll(query);
  }

  @ApiOperation({ summary: 'Resolve alert' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch(':id/resolve')
  resolve(@Param('id') id: string, @Body() dto: ResolveAlertDto) {
    return this.alertsService.resolve(id, dto);
  }

  @ApiOperation({ summary: 'Recalculate system alerts for a port' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Post('recalculate/:portId')
  recalculate(@Param('portId') portId: string) {
    return this.alertsService.recalculatePortAlerts(portId);
  }
}
