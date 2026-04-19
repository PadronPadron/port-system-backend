import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateCorrectiveActionDto {
  @IsString()
  incidentId: string;

  @IsString()
  @MaxLength(160)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsString()
  ownerId?: string;

  @IsOptional()
  @IsDateString()
  dueAt?: string;
}
