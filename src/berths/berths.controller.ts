import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Role } from '../auth/role.enum';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { BerthsService } from './berths.service';
import { CreateBerthDto } from './dto/create-berth.dto';
import { UpdateBerthDto } from './dto/update-berth.dto';
import { CreateBerthWindowDto } from './dto/create-berth-window.dto';

@ApiTags('Berths')
@UseGuards(RolesGuard)
@Controller({
  path: 'berths',
  version: '1',
})
export class BerthsController {
  constructor(private readonly berthsService: BerthsService) {}

  @ApiOperation({ summary: 'Create a berth' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Post()
  create(@Body() dto: CreateBerthDto) {
    return this.berthsService.create(dto);
  }

  @ApiOperation({ summary: 'List berths' })
  @ApiQuery({ name: 'portId', required: false })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.OPERATOR,
    Role.VIEWER,
  )
  @Get()
  findAll(@Query('portId') portId?: string) {
    return this.berthsService.findAll(portId);
  }

  @ApiOperation({ summary: 'List berth windows' })
  @ApiQuery({ name: 'portId', required: false })
  @ApiQuery({ name: 'berthId', required: false })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.OPERATOR,
    Role.VIEWER,
  )
  @Get('windows/list')
  findWindows(
    @Query('portId') portId?: string,
    @Query('berthId') berthId?: string,
  ) {
    return this.berthsService.findWindows(portId, berthId);
  }

  @ApiOperation({ summary: 'Get berth details' })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.OPERATOR,
    Role.VIEWER,
  )
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.berthsService.findOne(id);
  }

  @ApiOperation({ summary: 'Update a berth' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateBerthDto) {
    return this.berthsService.update(id, dto);
  }

  @ApiOperation({ summary: 'Create a berth window booking' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Post('windows')
  createWindow(@Body() dto: CreateBerthWindowDto) {
    return this.berthsService.createWindow(dto);
  }
}
