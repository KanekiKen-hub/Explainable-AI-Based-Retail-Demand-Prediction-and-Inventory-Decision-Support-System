import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

const emptyToNull = ({ value }: { value: unknown }) => {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }
  return value;
};

export class UpdateSupplierDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @Transform(emptyToNull)
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsString()
  contactPerson?: string | null;

  @IsOptional()
  @Transform(emptyToNull)
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsEmail()
  email?: string | null;

  @IsOptional()
  @Transform(emptyToNull)
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsString()
  phone?: string | null;

  @IsOptional()
  @Transform(emptyToNull)
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsString()
  address?: string | null;

  @IsOptional()
  @Transform(emptyToNull)
  @ValidateIf((_obj, value) => value !== null && value !== undefined)
  @IsInt()
  @Min(0)
  leadTimeDays?: number | null;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
