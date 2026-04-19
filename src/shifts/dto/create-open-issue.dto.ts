import { AlertSeverity } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateOpenIssueDto {
  @IsString()
  portId: string;

  @IsOptional()
  @IsString()
  shiftId?: string;

  @IsString()
  @MaxLength(160)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsEnum(AlertSeverity)
  severity: AlertSeverity;

  @IsOptional()
  @IsString()
  createdBy?: string;
}
