import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { Role } from '../role.enum';

export class CreateApiClientDto {
  @IsString()
  @MaxLength(120)
  name: string;

  @IsEnum(Role)
  role: Role;

  @IsOptional()
  @IsString()
  clientId?: string;

  @IsOptional()
  @IsString()
  portId?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
