import { SlotType } from '@prisma/client';
import { IsDateString, IsEnum, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateSlotDto {
  @IsString()
  portId: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  resource: string;

  @IsEnum(SlotType)
  slotType: SlotType;

  @IsDateString()
  startAt: string;

  @IsDateString()
  endAt: string;
}
