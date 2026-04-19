import { Controller, Get, UseGuards } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../auth/role.enum';
import { RolesGuard } from '../auth/roles.guard';
import { VesselTypesService } from './vessel-types.service';

@UseGuards(RolesGuard)
@Controller('vessel-types')
export class VesselTypesController {
  constructor(private readonly vesselTypesService: VesselTypesService) {}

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
  findAll() {
    return this.vesselTypesService.findAll();
  }
}
