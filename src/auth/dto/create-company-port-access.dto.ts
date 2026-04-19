import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateCompanyPortAccessDto {
  @IsString()
  clientId: string;

  @IsString()
  portId: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  plan?: 'BASIC' | 'STANDARD' | 'ENTERPRISE';

  @IsOptional()
  @IsInt()
  @Min(1)
  maxUsers?: number;

  @IsOptional()
  @IsBoolean()
  portalEnabled?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  contractNumber?: string;
}
