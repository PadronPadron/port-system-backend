import {
  IsDateString,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateOperationDocumentDto {
  @IsString()
  operationId: string;

  @IsString()
  documentTypeId: string;

  @IsString()
  @MinLength(2)
  @MaxLength(150)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  comment?: string;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}
