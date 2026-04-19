import { Module } from '@nestjs/common';
import { ConvoysController } from './convoys.controller';
import { ConvoysService } from './convoys.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [ConvoysController],
  providers: [ConvoysService],
  exports: [ConvoysService],
})
export class ConvoysModule {}
