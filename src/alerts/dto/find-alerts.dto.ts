import { AlertCategory, AlertSeverity } from '@prisma/client';
import { IsEnum, IsOptional, IsString } from 'class-validator';

export class FindAlertsDto {
  @IsOptional()
  @IsString()
  portId?: string;

  @IsOptional()
  @IsEnum(AlertSeverity)
  severity?: AlertSeverity;

  @IsOptional()
  @IsEnum(AlertCategory)
  category?: AlertCategory;

  @IsOptional()
  @IsString()
  status?: 'open' | 'resolved';
}
