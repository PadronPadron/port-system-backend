import { CargoMovementType } from '@prisma/client';
import { IsEnum, IsNumberString, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateCargoMovementDto {
  @IsString()
  inventoryLotId: string;

  @IsOptional()
  @IsString()
  operationId?: string;

  @IsEnum(CargoMovementType)
  type: CargoMovementType;

  @IsNumberString()
  quantity: string;

  @IsOptional()
  @IsString()
  fromLocationId?: string;

  @IsOptional()
  @IsString()
  toLocationId?: string;

  @IsOptional()
  @IsString()
  createdBy?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
