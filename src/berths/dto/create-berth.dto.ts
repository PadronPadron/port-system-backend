import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateBerthDto {
  @IsString()
  portId: string;

  @IsString()
  @MaxLength(64)
  code: string;

  @IsString()
  @MaxLength(128)
  name: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
