import { TransportType } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateOperationDto {
  @IsString()
  portId: string;

  @IsOptional()
  @IsEnum(TransportType)
  transportType?: TransportType;

  @IsString()
  @MinLength(2)
  @MaxLength(50)
  bargeNumber: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  bargeName?: string;

  @IsOptional()
  @IsString()
  convoyId?: string;

  @IsOptional()
  @IsString()
  leadVesselUnitId?: string;

  @IsOptional()
  @IsString()
  vesselTypeId?: string;

  @IsOptional()
  @IsString()
  clientId?: string;
  
  @IsOptional()
  @IsDateString()
  eta?: string;

  @IsOptional()
  @IsDateString()
  plannedStart?: string;

  @IsOptional()
  @IsDateString()
  plannedEnd?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
