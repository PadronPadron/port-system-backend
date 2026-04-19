import { IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateOperationEventDto {
  @IsString()
  @MaxLength(100)
  eventType: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  source?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  justification?: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  createdBy?: string;
}
