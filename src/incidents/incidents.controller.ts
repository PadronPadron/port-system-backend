import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Role } from '../auth/role.enum';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { IncidentsService } from './incidents.service';
import { CreateIncidentDto } from './dto/create-incident.dto';
import { ResolveIncidentDto } from './dto/resolve-incident.dto';
import { CreateCorrectiveActionDto } from './dto/create-corrective-action.dto';

@ApiTags('Incidents')
@UseGuards(RolesGuard)
@Controller({
  path: 'incidents',
  version: '1',
})
export class IncidentsController {
  constructor(private readonly incidentsService: IncidentsService) {}

  @ApiOperation({ summary: 'Create incident' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.OPERATOR, Role.GATE_OPERATOR)
  @Post()
  create(@Body() dto: CreateIncidentDto) {
    return this.incidentsService.create(dto);
  }

  @ApiOperation({ summary: 'List incidents' })
  @ApiQuery({ name: 'portId', required: false })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.OPERATOR, Role.GATE_OPERATOR, Role.VIEWER)
  @Get()
  findAll(@Query('portId') portId?: string) {
    return this.incidentsService.findAll(portId);
  }

  @ApiOperation({ summary: 'Resolve incident' })
  @Roles(Role.ADMIN, Role.SUPERVISOR)
  @Patch(':id/resolve')
  resolve(@Param('id') id: string, @Body() dto: ResolveIncidentDto) {
    return this.incidentsService.resolve(id, dto);
  }

  @ApiOperation({ summary: 'Create corrective action' })
  @Roles(Role.ADMIN, Role.SUPERVISOR)
  @Post('corrective-actions')
  createCorrectiveAction(@Body() dto: CreateCorrectiveActionDto) {
    return this.incidentsService.createCorrectiveAction(dto);
  }

  @ApiOperation({ summary: 'List corrective actions by incident' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.VIEWER)
  @Get(':id/corrective-actions')
  listCorrectiveActions(@Param('id') id: string) {
    return this.incidentsService.listCorrectiveActions(id);
  }
}
