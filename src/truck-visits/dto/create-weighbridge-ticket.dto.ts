import { WeighbridgeStage } from '@prisma/client';
import {
  IsEnum,
  IsNumberString,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateWeighbridgeTicketDto {
  @IsString()
  @MaxLength(80)
  ticketNumber: string;

  @IsEnum(WeighbridgeStage)
  stage: WeighbridgeStage;

  @IsOptional()
  @IsNumberString()
  tareWeight?: string;

  @IsOptional()
  @IsNumberString()
  grossWeight?: string;

  @IsOptional()
  @IsNumberString()
  netWeight?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
