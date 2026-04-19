import { IsNumberString, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateInventoryLotDto {
  @IsString()
  portId: string;

  @IsString()
  cargoTypeId: string;

  @IsString()
  stockLocationId: string;

  @IsOptional()
  @IsString()
  operationId?: string;

  @IsString()
  @MaxLength(80)
  lotCode: string;

  @IsNumberString()
  quantity: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  unit?: string;
}
