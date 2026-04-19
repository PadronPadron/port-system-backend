import { CargoQualityStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateCargoQualityCheckDto {
  @IsString()
  inventoryLotId: string;

  @IsEnum(CargoQualityStatus)
  status: CargoQualityStatus;

  @IsOptional()
  @IsString()
  checkedBy?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
