import {
  CompanyBusinessRole,
  OperationDirection,
  TransportType,
} from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateDocumentRequirementRuleDto {
  @IsOptional()
  @IsString()
  portId?: string;

  @IsString()
  documentTypeId: string;

  @IsOptional()
  @IsString()
  cargoTypeId?: string;

  @IsOptional()
  @IsEnum(CompanyBusinessRole)
  companyType?: CompanyBusinessRole;

  @IsOptional()
  @IsEnum(OperationDirection)
  direction?: OperationDirection;

  @IsOptional()
  @IsEnum(TransportType)
  transportType?: TransportType;

  @IsOptional()
  @IsBoolean()
  hazardousCargo?: boolean;

  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;
}
