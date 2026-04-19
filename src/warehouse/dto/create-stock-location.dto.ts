import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateStockLocationDto {
  @IsString()
  portId: string;

  @IsString()
  @MaxLength(64)
  code: string;

  @IsString()
  @MaxLength(128)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
