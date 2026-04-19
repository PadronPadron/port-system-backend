import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateShiftDto {
  @IsString()
  portId: string;

  @IsString()
  @MaxLength(80)
  name: string;

  @IsDateString()
  startAt: string;

  @IsOptional()
  @IsString()
  startedBy?: string;
}
