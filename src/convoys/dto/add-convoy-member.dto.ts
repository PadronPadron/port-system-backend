import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class AddConvoyMemberDto {
  @IsString()
  vesselUnitId: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(99)
  position?: number;

  @IsOptional()
  @IsString()
  role?: string;
}
