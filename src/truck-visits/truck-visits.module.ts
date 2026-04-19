import { Module } from '@nestjs/common';
import { TruckVisitsController } from './truck-visits.controller';
import { TruckVisitsService } from './truck-visits.service';

@Module({
  controllers: [TruckVisitsController],
  providers: [TruckVisitsService],
})
export class TruckVisitsModule {}
