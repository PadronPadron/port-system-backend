import { OperationStatus, TransportType } from '@prisma/client';
import { IsEnum, IsOptional, IsString } from 'class-validator';

export class FindOperationsDto {
  @IsOptional()
  @IsEnum(OperationStatus)
  status?: OperationStatus;

  @IsOptional()
  @IsEnum(TransportType)
  transportType?: TransportType;

  @IsOptional()
  @IsString()
  bargeNumber?: string;
}
