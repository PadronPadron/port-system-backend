import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Role } from '../auth/role.enum';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { QueueService } from './queue.service';
import { CreateQueueEntryDto } from './dto/create-queue-entry.dto';
import { ReorderQueueEntryDto } from './dto/reorder-queue-entry.dto';
import { CreateQueueRuleDto } from './dto/create-queue-rule.dto';

@ApiTags('Queue')
@UseGuards(RolesGuard)
@Controller({
  path: 'queue',
  version: '1',
})
export class QueueController {
  constructor(private readonly queueService: QueueService) {}

  @ApiOperation({ summary: 'Create a queue entry' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.GATE_OPERATOR)
  @Post('entries')
  createEntry(@Body() dto: CreateQueueEntryDto) {
    return this.queueService.createEntry(dto);
  }

  @ApiOperation({ summary: 'List queue entries' })
  @ApiQuery({ name: 'portId', required: false })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.GATE_OPERATOR,
    Role.OPERATOR,
    Role.VIEWER,
  )
  @Get('entries')
  findAll(@Query('portId') portId?: string) {
    return this.queueService.findAll(portId);
  }

  @ApiOperation({ summary: 'Explain queue position' })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.GATE_OPERATOR,
    Role.OPERATOR,
    Role.VIEWER,
  )
  @Get('entries/:id/explain')
  explainPosition(@Param('id') id: string) {
    return this.queueService.explainPosition(id);
  }

  @ApiOperation({ summary: 'Manually reorder queue entry' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch('entries/:id/reorder')
  reorder(@Param('id') id: string, @Body() dto: ReorderQueueEntryDto) {
    return this.queueService.reorder(id, dto);
  }

  @ApiOperation({ summary: 'Freeze queue entry' })
  @ApiQuery({ name: 'reason', required: false })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch('entries/:id/freeze')
  freeze(@Param('id') id: string, @Query('reason') reason?: string) {
    return this.queueService.freeze(id, reason);
  }

  @ApiOperation({ summary: 'Unfreeze queue entry' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch('entries/:id/unfreeze')
  unfreeze(@Param('id') id: string) {
    return this.queueService.unfreeze(id);
  }

  @ApiOperation({ summary: 'Complete queue entry' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch('entries/:id/complete')
  complete(@Param('id') id: string) {
    return this.queueService.complete(id);
  }

  @ApiOperation({ summary: 'Create a queue rule' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Post('rules')
  createRule(@Body() dto: CreateQueueRuleDto) {
    return this.queueService.createRule(dto);
  }

  @ApiOperation({ summary: 'List queue rules' })
  @ApiQuery({ name: 'portId', required: false })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.GATE_OPERATOR,
    Role.OPERATOR,
    Role.VIEWER,
  )
  @Get('rules')
  findRules(@Query('portId') portId?: string) {
    return this.queueService.findRules(portId);
  }

  @ApiOperation({ summary: 'Freeze queue by rule' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch('rules/:id/freeze')
  freezeRule(@Param('id') id: string) {
    return this.queueService.setRuleFreezeState(id, true);
  }

  @ApiOperation({ summary: 'Unfreeze queue by rule' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch('rules/:id/unfreeze')
  unfreezeRule(@Param('id') id: string) {
    return this.queueService.setRuleFreezeState(id, false);
  }
}
