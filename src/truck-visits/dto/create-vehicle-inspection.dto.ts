import { InspectionStatus } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateVehicleInspectionDto {
  @IsString()
  @MaxLength(80)
  inspectionType: string;

  @IsEnum(InspectionStatus)
  status: InspectionStatus;

  @IsOptional()
  @IsBoolean()
  driverDocsValid?: boolean;

  @IsOptional()
  @IsBoolean()
  securityCheckPassed?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
