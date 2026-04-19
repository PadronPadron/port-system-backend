import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../auth/role.enum';
import { RolesGuard } from '../auth/roles.guard';
import { ConvoysService } from './convoys.service';
import { CreateVesselUnitDto } from './dto/create-vessel-unit.dto';
import { CreateConvoyDto } from './dto/create-convoy.dto';
import { AddConvoyMemberDto } from './dto/add-convoy-member.dto';

@ApiTags('Convoys')
@UseGuards(RolesGuard)
@Controller({
  path: 'convoys',
  version: '1',
})
export class ConvoysController {
  constructor(private readonly convoysService: ConvoysService) {}

  @ApiOperation({ summary: 'Create vessel unit' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Post('vessel-units')
  createVesselUnit(@Body() dto: CreateVesselUnitDto) {
    return this.convoysService.createVesselUnit(dto);
  }

  @ApiOperation({ summary: 'List vessel units' })
  @ApiQuery({ name: 'portId', required: false })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.OPERATOR, Role.VIEWER)
  @Get('vessel-units')
  findVesselUnits(@Query('portId') portId?: string) {
    return this.convoysService.findVesselUnits(portId);
  }

  @ApiOperation({ summary: 'Create convoy' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Post()
  createConvoy(@Body() dto: CreateConvoyDto) {
    return this.convoysService.createConvoy(dto);
  }

  @ApiOperation({ summary: 'List convoys' })
  @ApiQuery({ name: 'portId', required: false })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.OPERATOR, Role.VIEWER)
  @Get()
  findConvoys(@Query('portId') portId?: string) {
    return this.convoysService.findConvoys(portId);
  }

  @ApiOperation({ summary: 'Add vessel unit to convoy' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Post(':id/members')
  addMember(@Param('id') id: string, @Body() dto: AddConvoyMemberDto) {
    return this.convoysService.addMember(id, dto);
  }
}
