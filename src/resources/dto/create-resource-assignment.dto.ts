import { ResourceAssignmentTargetType } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateResourceAssignmentDto {
  @IsString()
  resourceId: string;

  @IsEnum(ResourceAssignmentTargetType)
  targetType: ResourceAssignmentTargetType;

  @IsOptional()
  @IsString()
  operationId?: string;

  @IsOptional()
  @IsString()
  truckVisitId?: string;

  @IsOptional()
  @IsString()
  berthWindowId?: string;

  @IsDateString()
  assignedFrom: string;

  @IsOptional()
  @IsDateString()
  assignedUntil?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
