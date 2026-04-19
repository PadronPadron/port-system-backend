import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ResolveIncidentDto {
  @IsOptional()
  @IsString()
  closedBy?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
