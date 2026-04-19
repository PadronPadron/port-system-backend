import { IsString } from 'class-validator';

export class AssignSlotDto {
  @IsString()
  slotId: string;
}
