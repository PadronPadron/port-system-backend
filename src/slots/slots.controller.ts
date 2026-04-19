import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../auth/role.enum';
import { RolesGuard } from '../auth/roles.guard';
import { CreateSlotDto } from './dto/create-slot.dto';
import { FindAvailableSlotsDto } from './dto/find-available-slots.dto';
import { SlotsService } from './slots.service';

@ApiTags('Slots')
@UseGuards(RolesGuard)
@Controller({
  path: 'slots',
  version: '1',
})
export class SlotsController {
  constructor(private readonly slotsService: SlotsService) {}

  @ApiOperation({ summary: 'Create a slot' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Post()
  create(@Body() dto: CreateSlotDto) {
    return this.slotsService.create({
      portId: dto.portId,
      resource: dto.resource,
      slotType: dto.slotType,
      startAt: new Date(dto.startAt),
      endAt: new Date(dto.endAt),
    });
  }

  @ApiOperation({ summary: 'Find available slots' })
  @ApiQuery({ name: 'resource', required: false })
  @ApiQuery({ name: 'slotType', required: false, enum: ['BARGE', 'TRUCK'] })
  @ApiQuery({ name: 'date', required: false, description: 'YYYY-MM-DD' })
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
  @Get('available')
  findAvailable(@Query() query: FindAvailableSlotsDto) {
    return this.slotsService.findAvailable(
      query.resource,
      query.slotType,
      query.date,
    );
  }

  @ApiOperation({ summary: 'List all slots' })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'slotType', required: false, enum: ['BARGE', 'TRUCK'] })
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
  findAll(
    @Query('status') status?: string,
    @Query('slotType') slotType?: string,
  ) {
    return this.slotsService.findAll(status, slotType);
  }
}
