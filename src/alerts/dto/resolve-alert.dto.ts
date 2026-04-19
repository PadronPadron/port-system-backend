import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ResolveAlertDto {
  @IsOptional()
  @IsString()
  resolvedBy?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  resolutionNote?: string;
}
