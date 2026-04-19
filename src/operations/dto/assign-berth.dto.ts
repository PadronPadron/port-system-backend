import { IsString } from 'class-validator';

export class AssignBerthDto {
  @IsString()
  berthId: string;
}
