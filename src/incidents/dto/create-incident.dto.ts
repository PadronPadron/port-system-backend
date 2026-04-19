import { AlertSeverity, IncidentType } from '@prisma/client';
import { IsDateString, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateIncidentDto {
  @IsString()
  portId: string;

  @IsEnum(IncidentType)
  type: IncidentType;

  @IsEnum(AlertSeverity)
  severity: AlertSeverity;

  @IsString()
  @MaxLength(160)
  title: string;

  @IsString()
  @MaxLength(2000)
  description: string;

  @IsOptional()
  @IsDateString()
  occurredAt?: string;

  @IsOptional()
  @IsString()
  reportedBy?: string;
}
