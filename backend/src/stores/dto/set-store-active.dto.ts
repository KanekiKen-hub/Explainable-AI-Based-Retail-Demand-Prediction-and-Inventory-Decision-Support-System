import { IsBoolean } from 'class-validator';

export class SetStoreActiveDto {
  @IsBoolean()
  active: boolean;
}
