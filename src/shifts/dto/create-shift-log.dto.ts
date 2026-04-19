import { IsString, MaxLength } from 'class-validator';

export class CreateShiftLogDto {
  @IsString()
  category: string;

  @IsString()
  @MaxLength(1000)
  note: string;

  @IsString()
  createdBy: string;
}
