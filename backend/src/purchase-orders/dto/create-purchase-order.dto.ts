import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
  registerDecorator,
  ValidateNested,
  ValidationOptions,
} from 'class-validator';

const emptyToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

function IsOptionalCalendarDate(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (target, propertyKey) => {
    registerDecorator({
      name: 'isOptionalCalendarDate',
      target: target.constructor,
      propertyName: String(propertyKey),
      options: validationOptions,
      validator: {
        validate(value: unknown) {
          if (value === undefined || value === null) return true;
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

export class CreatePurchaseOrderItemDto {
  @IsString()
  @Matches(/^P\d{4}$/)
  productId: string;

  @IsInt()
  @Min(1)
  orderedQuantity: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  unitPrice?: number;
}

export class CreatePurchaseOrderDto {
  @IsString()
  supplierId: string;

  @IsString()
  @Matches(/^S\d{3}$/)
  storeId: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty({
    message:
      'predictionId is required; purchase orders must originate from a completed demand prediction.',
  })
  predictionId: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsOptionalCalendarDate()
  expectedDeliveryDate?: string;

  @IsOptional()
  @IsString()
  @Transform(emptyToUndefined)
  notes?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreatePurchaseOrderItemDto)
  items: CreatePurchaseOrderItemDto[];
}
