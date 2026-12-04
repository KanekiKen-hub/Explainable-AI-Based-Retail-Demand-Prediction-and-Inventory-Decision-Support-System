import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { PREDICTION_DOMAIN, PRODUCT_CATEGORIES } from '../prediction-domain.js';

function requiredNumberTransform({ value }: { value: unknown }): number {
  if (
    value === null ||
    typeof value === 'boolean' ||
    (typeof value === 'string' && value.trim() === '')
  ) {
    return Number.NaN;
  }
  return Number(value);
}

function IsCatalogProductCategory(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (target, propertyKey) => {
    registerDecorator({
      name: 'isCatalogProductCategory',
      target: target.constructor,
      propertyName: String(propertyKey),
      options: validationOptions,
      validator: {
        validate(category: unknown, args: ValidationArguments) {
          const productId = (args.object as { productId?: string }).productId;
          return (
            typeof productId === 'string' &&
            PRODUCT_CATEGORIES[productId] === category
          );
        },
        defaultMessage(args: ValidationArguments) {
          const productId = (args.object as { productId?: string }).productId;
          const expectedCategory = productId
            ? PRODUCT_CATEGORIES[productId]
            : undefined;
          return expectedCategory
            ? `category must be ${expectedCategory} for product ${productId}.`
            : 'category must match a supported product.';
        },
      },
    });
  };
}

function IsTrainingForecastDate(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (target, propertyKey) => {
    registerDecorator({
      name: 'isTrainingForecastDate',
      target: target.constructor,
      propertyName: String(propertyKey),
      options: validationOptions,
      validator: {
        validate(value: unknown, args: ValidationArguments) {
          if (typeof value !== 'string') return false;
          const date = new Date(`${value}T00:00:00.000Z`);
          if (
            Number.isNaN(date.getTime()) ||
            date.toISOString().slice(0, 10) !== value ||
            value < PREDICTION_DOMAIN.dateRange.min ||
            value > PREDICTION_DOMAIN.dateRange.max
          ) {
            return false;
          }
          const input = args.object as {
            year?: number;
            month?: number;
            dayOfWeek?: number;
          };
          return (
            input.year === date.getUTCFullYear() &&
            input.month === date.getUTCMonth() + 1 &&
            input.dayOfWeek === (date.getUTCDay() + 6) % 7
          );
        },
        defaultMessage() {
          return `forecastDate must be between ${PREDICTION_DOMAIN.dateRange.min} and ${PREDICTION_DOMAIN.dateRange.max} and match year, month, and dayOfWeek.`;
        },
      },
    });
  };
}

function AreDerivedFeaturesInTrainingDomain(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (target, propertyKey) => {
    registerDecorator({
      name: 'areDerivedFeaturesInTrainingDomain',
      target: target.constructor,
      propertyName: String(propertyKey),
      options: validationOptions,
      validator: {
        validate(_value: unknown, args: ValidationArguments) {
          const input = args.object as {
            price?: number;
            discount?: number;
            competitorPricing?: number;
          };
          const { price, discount, competitorPricing } = input;
          if (
            typeof price !== 'number' ||
            typeof discount !== 'number' ||
            typeof competitorPricing !== 'number' ||
            !Number.isFinite(price) ||
            !Number.isFinite(discount) ||
            !Number.isFinite(competitorPricing)
          ) {
            return false;
          }
          const effectivePrice = price * (1 - discount / 100);
          const competitivePriceDifference = effectivePrice - competitorPricing;
          const effectiveBounds =
            PREDICTION_DOMAIN.numericBounds.effectivePrice;
          const differenceBounds =
            PREDICTION_DOMAIN.numericBounds.competitivePriceDifference;
          return (
            effectivePrice >= effectiveBounds.min &&
            effectivePrice <= effectiveBounds.max &&
            competitivePriceDifference >= differenceBounds.min &&
            competitivePriceDifference <= differenceBounds.max
          );
        },
        defaultMessage() {
          return 'effective price or competitive price difference is outside observed training-data bounds.';
        },
      },
    });
  };
}

export class CreatePredictionDto {
  @IsString()
  @Matches(/^S\d{3}$/)
  @IsIn(['S001', 'S002', 'S003', 'S004', 'S005'])
  storeId: string;

  @IsString()
  @Matches(/^P\d{4}$/)
  @IsIn(Object.keys(PRODUCT_CATEGORIES))
  productId: string;

  @IsString()
  @IsIn(['Clothing', 'Electronics', 'Furniture', 'Groceries', 'Toys'])
  @IsCatalogProductCategory()
  category: string;

  @IsString()
  @IsIn(['East', 'North', 'South', 'West'])
  region: string;

  @IsNumber()
  @Min(PREDICTION_DOMAIN.numericBounds.price.min)
  @Max(PREDICTION_DOMAIN.numericBounds.price.max)
  @Transform(requiredNumberTransform)
  price: number;

  @IsNumber()
  @Min(PREDICTION_DOMAIN.numericBounds.discount.min)
  @Max(PREDICTION_DOMAIN.numericBounds.discount.max)
  @Transform(requiredNumberTransform)
  discount: number;

  @IsBoolean()
  promotion: boolean;

  @IsString()
  @IsIn(['Sunny', 'Cloudy', 'Rainy', 'Snowy'])
  weatherCondition: string;

  @IsString()
  @IsIn(['Winter', 'Spring', 'Summer', 'Autumn'])
  seasonality: string;

  @IsBoolean()
  festivalPeriod: boolean;

  @IsNumber()
  @IsInt()
  @Min(PREDICTION_DOMAIN.numericBounds.inventoryLevel.min)
  @Max(PREDICTION_DOMAIN.numericBounds.inventoryLevel.max)
  @Transform(requiredNumberTransform)
  inventoryLevel: number;

  @IsNumber()
  @Min(PREDICTION_DOMAIN.numericBounds.competitorPricing.min)
  @Max(PREDICTION_DOMAIN.numericBounds.competitorPricing.max)
  @Transform(requiredNumberTransform)
  @AreDerivedFeaturesInTrainingDomain()
  competitorPricing: number;

  @IsDateString()
  @IsTrainingForecastDate()
  forecastDate: string;

  @IsNumber()
  @Min(0)
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === undefined ||
    value === null ||
    typeof value === 'boolean' ||
    (typeof value === 'string' && value.trim() === '')
      ? typeof value === 'boolean'
        ? Number.NaN
        : undefined
      : Number(value),
  )
  safetyStock?: number;

  @IsBoolean()
  @IsOptional()
  epidemic?: boolean;

  @IsNumber()
  @IsInt()
  @Min(PREDICTION_DOMAIN.numericBounds.year.min)
  @Max(PREDICTION_DOMAIN.numericBounds.year.max)
  @Transform(requiredNumberTransform)
  year: number;

  @IsNumber()
  @IsInt()
  @Min(PREDICTION_DOMAIN.numericBounds.month.min)
  @Max(PREDICTION_DOMAIN.numericBounds.month.max)
  @Transform(requiredNumberTransform)
  month: number;

  @IsNumber()
  @IsInt()
  @Min(PREDICTION_DOMAIN.numericBounds.dayOfWeek.min)
  @Max(PREDICTION_DOMAIN.numericBounds.dayOfWeek.max)
  @Transform(requiredNumberTransform)
  dayOfWeek: number;
}
