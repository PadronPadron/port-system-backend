import { IsOptional, IsString } from 'class-validator';

export class CloseShiftDto {
  @IsOptional()
  @IsString()
  handedOverTo?: string;

  @IsOptional()
  @IsString()
  acceptedBy?: string;
}
