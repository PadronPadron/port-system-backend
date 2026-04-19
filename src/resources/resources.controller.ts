import { Body, Controller, Get, Patch, Post, Query, Param, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Role } from '../auth/role.enum';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { ResourcesService } from './resources.service';
import { CreatePortResourceDto } from './dto/create-port-resource.dto';
import { UpdatePortResourceDto } from './dto/update-port-resource.dto';
import { CreateResourceAssignmentDto } from './dto/create-resource-assignment.dto';
import { CreateResourceDowntimeDto } from './dto/create-resource-downtime.dto';

@ApiTags('Resources')
@UseGuards(RolesGuard)
@Controller({
  path: 'resources',
  version: '1',
})
export class ResourcesController {
  constructor(private readonly resourcesService: ResourcesService) {}

  @ApiOperation({ summary: 'Create a port resource' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Post()
  create(@Body() dto: CreatePortResourceDto) {
    return this.resourcesService.create(dto);
  }

  @ApiOperation({ summary: 'List port resources' })
  @ApiQuery({ name: 'portId', required: false })
  @ApiQuery({ name: 'type', required: false })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.OPERATOR, Role.VIEWER)
  @Get()
  findAll(@Query('portId') portId?: string, @Query('type') type?: string) {
    return this.resourcesService.findAll(portId, type);
  }

  @ApiOperation({ summary: 'Update a port resource' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdatePortResourceDto) {
    return this.resourcesService.update(id, dto);
  }

  @ApiOperation({ summary: 'Assign resource to operation, truck visit, or berth window' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Post('assignments')
  createAssignment(@Body() dto: CreateResourceAssignmentDto) {
    return this.resourcesService.createAssignment(dto);
  }

  @ApiOperation({ summary: 'List resource assignments' })
  @ApiQuery({ name: 'portId', required: false })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.OPERATOR, Role.VIEWER)
  @Get('assignments/list')
  listAssignments(@Query('portId') portId?: string) {
    return this.resourcesService.listAssignments(portId);
  }

  @ApiOperation({ summary: 'Create resource downtime' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Post('downtimes')
  createDowntime(@Body() dto: CreateResourceDowntimeDto) {
    return this.resourcesService.createDowntime(dto);
  }

  @ApiOperation({ summary: 'List resource downtimes' })
  @ApiQuery({ name: 'portId', required: false })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.OPERATOR, Role.VIEWER)
  @Get('downtimes/list')
  listDowntimes(@Query('portId') portId?: string) {
    return this.resourcesService.listDowntimes(portId);
  }
}
