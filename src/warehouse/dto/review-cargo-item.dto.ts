import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class ReviewCargoItemDto {
  @IsString()
  @IsIn(['READY', 'PENDING'])
  status: 'READY' | 'PENDING';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  comment?: string;
}