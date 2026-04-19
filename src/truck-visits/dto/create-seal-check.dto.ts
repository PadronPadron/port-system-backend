import { InspectionStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateSealCheckDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  sealNumber?: string;

  @IsEnum(InspectionStatus)
  status: InspectionStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
