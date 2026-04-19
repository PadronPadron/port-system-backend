import { VesselUnitType } from '@prisma/client';
import { IsBoolean, IsEnum, IsNumberString, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateVesselUnitDto {
  @IsString()
  portId: string;

  @IsOptional()
  @IsString()
  vesselTypeId?: string;

  @IsOptional()
  @IsEnum(VesselUnitType)
  unitType?: VesselUnitType;

  @IsString()
  @MaxLength(50)
  code: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  registrationNumber?: string;

  @IsOptional()
  @IsNumberString()
  draftMeters?: string;

  @IsOptional()
  @IsBoolean()
  hazardousCargo?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
