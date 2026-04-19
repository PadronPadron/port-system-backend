import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '../auth/role.enum';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AuthService } from '../auth/auth.service';
import { CreatePortDto } from './dto/create-port.dto';
import { CreatePortUserDto } from './dto/create-port-user.dto';
import { UpdatePortDto } from './dto/update-port.dto';
import { PortsService } from './ports.service';

@ApiTags('Ports')
@UseGuards(RolesGuard)
@Controller({
  path: 'ports',
  version: '1',
})
export class PortsController {
  constructor(
    private readonly portsService: PortsService,
    private readonly authService: AuthService,
  ) {}

  @ApiOperation({ summary: 'Create a port tenant' })
  @Roles(Role.ADMIN)
  @Post()
  create(@Body() dto: CreatePortDto) {
    return this.portsService.create(dto);
  }

  @ApiOperation({ summary: 'List ports' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Get()
  findAll() {
    return this.portsService.findAll();
  }

  @ApiOperation({ summary: 'Get one port' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.portsService.findOne(id);
  }

  @ApiOperation({ summary: 'Update port settings' })
  @Roles(Role.ADMIN)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdatePortDto) {
    return this.portsService.update(id, dto);
  }

  @ApiOperation({ summary: 'Deactivate a port' })
  @Roles(Role.ADMIN)
  @Patch(':id/deactivate')
  deactivate(@Param('id') id: string) {
    return this.portsService.setActiveState(id, false);
  }

  @ApiOperation({ summary: 'Reactivate a port' })
  @Roles(Role.ADMIN)
  @Patch(':id/reactivate')
  reactivate(@Param('id') id: string) {
    return this.portsService.setActiveState(id, true);
  }

  @ApiOperation({ summary: 'Get port summary for admin dashboard' })
  @Roles(Role.ADMIN, Role.SUPERVISOR)
  @Get(':id/summary')
  getSummary(@Param('id') id: string) {
    return this.portsService.getSummary(id);
  }

  @ApiOperation({ summary: 'Create a staff user for a port' })
  @Roles(Role.ADMIN, Role.SUPERVISOR)
  @Post(':id/users')
  createUser(@Param('id') id: string, @Body() dto: CreatePortUserDto) {
    return this.authService.createPortUser(id, dto);
  }

  @ApiOperation({ summary: 'List staff users for a port' })
  @Roles(Role.ADMIN, Role.SUPERVISOR)
  @Get(':id/users')
  findUsers(@Param('id') id: string) {
    return this.authService.findPortUsers(id);
  }

  @ApiOperation({ summary: 'Deactivate a port staff user' })
  @Roles(Role.ADMIN, Role.SUPERVISOR)
  @Patch(':id/users/:userId/deactivate')
  deactivateUser(@Param('id') id: string, @Param('userId') userId: string) {
    return this.authService.setPortUserActiveState(id, userId, false);
  }

  @ApiOperation({ summary: 'Reactivate a port staff user' })
  @Roles(Role.ADMIN, Role.SUPERVISOR)
  @Patch(':id/users/:userId/reactivate')
  reactivateUser(@Param('id') id: string, @Param('userId') userId: string) {
    return this.authService.setPortUserActiveState(id, userId, true);
  }

  @ApiOperation({ summary: 'Reset password for a port staff user' })
  @Roles(Role.ADMIN, Role.SUPERVISOR)
  @Post(':id/users/:userId/reset-password')
  resetUserPassword(@Param('id') id: string, @Param('userId') userId: string) {
    return this.authService.resetPortUserPassword(id, userId);
  }
}
