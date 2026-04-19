import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateCargoReadinessCheckDto {
  @IsString()
  inventoryLotId: string;

  @IsOptional()
  @IsString()
  operationId?: string;

  @IsString()
  @IsIn(['PENDING', 'READY'])
  status: 'PENDING' | 'READY';

  @IsOptional()
  @IsString()
  checkedBy?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
