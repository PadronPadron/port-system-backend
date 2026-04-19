import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class ReviewOperationDocumentDto {
  @IsString()
  @IsIn(['VERIFIED', 'REJECTED'])
  status: 'VERIFIED' | 'REJECTED';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  comment?: string;
}