import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateHandoverNoteDto {
  @IsString()
  @MaxLength(1000)
  note: string;

  @IsOptional()
  @IsBoolean()
  isCritical?: boolean;

  @IsOptional()
  @IsString()
  createdBy?: string;
}
