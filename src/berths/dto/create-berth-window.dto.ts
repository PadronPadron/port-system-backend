import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateBerthWindowDto {
  @IsString()
  berthId: string;

  @IsOptional()
  @IsString()
  operationId?: string;

  @IsOptional()
  @IsString()
  slotId?: string;

  @IsDateString()
  startAt: string;

  @IsDateString()
  endAt: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
