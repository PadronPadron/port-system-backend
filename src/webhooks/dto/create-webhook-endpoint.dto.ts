import { WebhookEvent } from '@prisma/client';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateWebhookEndpointDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  description?: string;

  @IsUrl({
    require_tld: false,
  })
  url: string;

  @IsOptional()
  @IsString()
  @MinLength(12)
  @MaxLength(255)
  secret?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  timeoutSeconds?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsArray()
  @ArrayNotEmpty()
  @IsEnum(WebhookEvent, { each: true })
  events: WebhookEvent[];
}
