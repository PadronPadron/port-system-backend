import {
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class UpdateCargoItemDto {
  @IsOptional()
  @IsString()
  cargoTypeId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  title?: string;

  @IsOptional()
  @IsString()
  quantity?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  unit?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  comment?: string;
}