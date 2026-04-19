import { GateCheckpointResult, GateCheckpointType } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateGateCheckpointEventDto {
  @IsEnum(GateCheckpointType)
  checkpointType: GateCheckpointType;

  @IsEnum(GateCheckpointResult)
  result: GateCheckpointResult;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  gateLane?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
