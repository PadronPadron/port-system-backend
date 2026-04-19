import { Module } from '@nestjs/common';
import { VesselTypesController } from './vessel-types.controller';
import { VesselTypesService } from './vessel-types.service';

@Module({
  controllers: [VesselTypesController],
  providers: [VesselTypesService],
})
export class VesselTypesModule {}