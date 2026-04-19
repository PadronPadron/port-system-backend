import { SlotType } from '@prisma/client';
import { IsEnum, IsOptional, IsString } from 'class-validator';

export class FindAvailableSlotsDto {
  @IsOptional()
  @IsString()
  resource?: string;

  @IsOptional()
  @IsEnum(SlotType)
  slotType?: SlotType;

  @IsOptional()
  @IsString()
  date?: string;
}
