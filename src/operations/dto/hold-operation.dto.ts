import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class HoldOperationDto {
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason: string;

  @IsOptional()
  @IsBoolean()
  blockAssignedSlot?: boolean;
}
