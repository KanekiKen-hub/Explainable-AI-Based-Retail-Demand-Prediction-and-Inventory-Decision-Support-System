import { IsBoolean } from 'class-validator';

export class SetSupplierActiveDto {
  @IsBoolean()
  active: boolean;
}
