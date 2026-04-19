import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Role } from '../auth/role.enum';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { ShiftsService } from './shifts.service';
import { CreateShiftDto } from './dto/create-shift.dto';
import { CreateShiftLogDto } from './dto/create-shift-log.dto';
import { CreateHandoverNoteDto } from './dto/create-handover-note.dto';
import { CreateOpenIssueDto } from './dto/create-open-issue.dto';
import { CloseShiftDto } from './dto/close-shift.dto';

@ApiTags('Shifts')
@UseGuards(RolesGuard)
@Controller({
  path: 'shifts',
  version: '1',
})
export class ShiftsController {
  constructor(private readonly shiftsService: ShiftsService) {}

  @ApiOperation({ summary: 'Create shift' })
  @Roles(Role.ADMIN, Role.SUPERVISOR)
  @Post()
  create(@Body() dto: CreateShiftDto) {
    return this.shiftsService.create(dto);
  }

  @ApiOperation({ summary: 'List shifts' })
  @ApiQuery({ name: 'portId', required: false })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.VIEWER)
  @Get()
  findAll(@Query('portId') portId?: string) {
    return this.shiftsService.findAll(portId);
  }

  @ApiOperation({ summary: 'Close shift' })
  @Roles(Role.ADMIN, Role.SUPERVISOR)
  @Patch(':id/close')
  close(@Param('id') id: string, @Body() dto: CloseShiftDto) {
    return this.shiftsService.close(id, dto);
  }

  @ApiOperation({ summary: 'Create shift log entry' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.OPERATOR, Role.GATE_OPERATOR)
  @Post(':id/logs')
  createLog(@Param('id') id: string, @Body() dto: CreateShiftLogDto) {
    return this.shiftsService.createLog(id, dto);
  }

  @ApiOperation({ summary: 'Create handover note' })
  @Roles(Role.ADMIN, Role.SUPERVISOR)
  @Post(':id/handover-notes')
  createHandoverNote(@Param('id') id: string, @Body() dto: CreateHandoverNoteDto) {
    return this.shiftsService.createHandoverNote(id, dto);
  }

  @ApiOperation({ summary: 'Create open issue' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.OPERATOR, Role.GATE_OPERATOR)
  @Post('open-issues')
  createOpenIssue(@Body() dto: CreateOpenIssueDto) {
    return this.shiftsService.createOpenIssue(dto);
  }

  @ApiOperation({ summary: 'Resolve open issue' })
  @ApiQuery({ name: 'resolvedBy', required: false })
  @Roles(Role.ADMIN, Role.SUPERVISOR)
  @Patch('open-issues/:id/resolve')
  resolveOpenIssue(@Param('id') id: string, @Query('resolvedBy') resolvedBy?: string) {
    return this.shiftsService.resolveOpenIssue(id, resolvedBy);
  }
}
