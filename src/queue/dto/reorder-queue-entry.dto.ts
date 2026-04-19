import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class ReorderQueueEntryDto {
  @IsInt()
  @Min(1)
  newPosition: number;

  @IsString()
  @MaxLength(500)
  reason: string;

  @IsOptional()
  @IsString()
  changedBy?: string;
}
