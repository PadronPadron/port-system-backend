import { IsString, MaxLength, MinLength } from 'class-validator';

export class ClientLoginDto {
  @IsString()
  @MinLength(3)
  @MaxLength(160)
  login: string;

  @IsString()
  @MinLength(8)
  @MaxLength(120)
  password: string;
}
