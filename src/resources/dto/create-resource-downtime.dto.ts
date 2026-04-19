import { ResourceDowntimeReason } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateResourceDowntimeDto {
  @IsString()
  resourceId: string;

  @IsEnum(ResourceDowntimeReason)
  reason: ResourceDowntimeReason;

  @IsDateString()
  startedAt: string;

  @IsOptional()
  @IsDateString()
  endedAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
