import {
  ArrayMinSize,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  Min,
} from 'class-validator';
import { CompanyBusinessRole } from '@prisma/client';

export class OnboardClientCompanyDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  portIds: string[];

  @IsString()
  @MinLength(2)
  @MaxLength(150)
  companyName: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  companyCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  companyNotes?: string;

  @IsOptional()
  @IsEnum(CompanyBusinessRole)
  companyType?: CompanyBusinessRole;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  plan?: 'BASIC' | 'STANDARD' | 'ENTERPRISE';

  @IsOptional()
  @IsInt()
  @Min(1)
  maxUsers?: number;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  representativeName: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(160)
  representativeEmail?: string;

  @IsString()
  @MinLength(3)
  @MaxLength(60)
  representativeLogin: string;

  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(120)
  temporaryPassword?: string;

  @IsOptional()
  @IsBoolean()
  createIntegrationKey?: boolean;
}
