import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateConvoyDto {
  @IsString()
  portId: string;

  @IsString()
  @MaxLength(50)
  code: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsDateString()
  eta?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
