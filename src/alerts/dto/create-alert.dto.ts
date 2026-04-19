import { AlertCategory, AlertSeverity } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateAlertDto {
  @IsString()
  portId: string;

  @IsEnum(AlertSeverity)
  severity: AlertSeverity;

  @IsEnum(AlertCategory)
  category: AlertCategory;

  @IsString()
  @MaxLength(160)
  title: string;

  @IsString()
  @MaxLength(1000)
  message: string;

  @IsOptional()
  @IsString()
  operationId?: string;

  @IsOptional()
  @IsString()
  truckVisitId?: string;

  @IsOptional()
  @IsString()
  queueEntryId?: string;

  @IsOptional()
  @IsString()
  berthId?: string;

  @IsOptional()
  @IsString()
  resourceId?: string;
}
