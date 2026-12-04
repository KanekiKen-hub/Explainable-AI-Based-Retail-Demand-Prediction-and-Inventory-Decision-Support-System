import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  registerDecorator,
  ValidationOptions,
} from 'class-validator';

function IsCalendarDateString(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (target, propertyKey) => {
    registerDecorator({
      name: 'isCalendarDateString',
      target: target.constructor,
      propertyName: String(propertyKey),
      options: validationOptions,
      validator: {
        validate(value: unknown) {
          if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
            return false;
          }
          const parsed = new Date(`${value}T00:00:00.000Z`);
          return (
            !Number.isNaN(parsed.getTime()) &&
            parsed.toISOString().slice(0, 10) === value
          );
        },
        defaultMessage() {
          return '$property must be a valid YYYY-MM-DD calendar date.';
        },
      },
    });
  };
}

export class ListPredictionHistoryDto {
  @IsOptional()
  @IsString()
  @Matches(/^P\d{4}$/)
  productId?: string;

  @IsOptional()
  @IsString()
  @Matches(/^S\d{3}$/)
  storeId?: string;

  @IsOptional()
  @IsString()
  @IsCalendarDateString()
  from?: string;

  @IsOptional()
  @IsString()
  @IsCalendarDateString()
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}
