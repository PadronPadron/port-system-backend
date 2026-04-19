import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Role } from '../auth/role.enum';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { KpiService } from './kpi.service';

@ApiTags('KPI')
@UseGuards(RolesGuard)
@Controller({
  path: 'kpi',
  version: '1',
})
export class KpiController {
  constructor(private readonly kpiService: KpiService) {}

  @ApiOperation({ summary: 'Get current KPI snapshot for port' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.VIEWER)
  @Get('ports/:portId/current')
  getPortCurrentSnapshot(@Param('portId') portId: string) {
    return this.kpiService.getPortCurrentSnapshot(portId);
  }

  @ApiOperation({ summary: 'Get daily KPI summary for port' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.VIEWER)
  @Get('ports/:portId/daily-summary')
  getPortDailySummary(@Param('portId') portId: string) {
    return this.kpiService.getPortDailySummary(portId);
  }

  @ApiOperation({ summary: 'Get KPI overview for client' })
  @ApiQuery({ name: 'portId', required: false })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.VIEWER, Role.CLIENT)
  @Get('clients/:clientId/overview')
  getClientOverview(
    @Param('clientId') clientId: string,
    @Query('portId') portId?: string,
  ) {
    return this.kpiService.getClientOverview(clientId, portId);
  }
}
