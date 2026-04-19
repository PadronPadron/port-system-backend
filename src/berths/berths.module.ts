import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { BerthsController } from './berths.controller';
import { BerthsService } from './berths.service';

@Module({
  imports: [PrismaModule],
  controllers: [BerthsController],
  providers: [BerthsService],
  exports: [BerthsService],
})
export class BerthsModule {}
