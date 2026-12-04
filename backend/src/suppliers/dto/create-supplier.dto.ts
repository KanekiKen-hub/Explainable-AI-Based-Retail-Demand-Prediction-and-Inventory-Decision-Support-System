import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
  MinLength,
} from 'class-validator';

const emptyToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

export class CreateSupplierDto {
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{2,40}$/)
  @Transform(emptyToUndefined)
  id?: string;

  @IsString()
  @MinLength(2)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  name: string;

  @IsOptional()
  @IsString()
  @Transform(emptyToUndefined)
  contactPerson?: string;

  @IsOptional()
  @IsEmail()
  @Transform(emptyToUndefined)
  email?: string;

  @IsOptional()
  @IsString()
  @Transform(emptyToUndefined)
  phone?: string;

  @IsOptional()
  @IsString()
  @Transform(emptyToUndefined)
  address?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  leadTimeDays?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
