import { IsString, MaxLength, MinLength } from 'class-validator';

export class PortLoginDto {
  @IsString()
  @MinLength(3)
  @MaxLength(160)
  login: string;

  @IsString()
  @MinLength(8)
  @MaxLength(120)
  password: string;
}
