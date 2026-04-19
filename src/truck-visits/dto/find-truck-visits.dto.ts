import { TruckVisitStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString } from 'class-validator';

export class FindTruckVisitsDto {
  @IsOptional()
  @IsEnum(TruckVisitStatus)
  status?: TruckVisitStatus;

  @IsOptional()
  @IsString()
  clientId?: string;

  @IsOptional()
  @IsString()
  slotId?: string;

  @IsOptional()
  @IsString()
  truckNumber?: string;
}
