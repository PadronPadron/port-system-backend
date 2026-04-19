import {
  IsDateString,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateTruckVisitDto {
  @IsString()
  portId: string;

  @IsString()
  clientId: string;

  @IsOptional()
  @IsString()
  slotId?: string;

  @IsOptional()
  @IsString()
  cargoTypeId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(40)
  truckNumber: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  trailerNumber?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  driverName: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  driverDocument?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  cargoDescription?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  referenceNumber?: string;

  @IsOptional()
  @IsDateString()
  plannedArrival?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
