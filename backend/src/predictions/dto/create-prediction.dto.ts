import { IsNumber, IsString, IsBoolean, IsOptional, Min } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreatePredictionDto {
  @IsString()
  storeId: string;

  @IsString()
  productId: string;

  @IsString()
  category: string;

  @IsString()
  region: string;

  @IsNumber()
  @Transform(({ value }: { value: any }) => Number(value))
  price: number;

  @IsNumber()
  @Transform(({ value }: { value: any }) => Number(value))
  discount: number;

  @IsBoolean()
  promotion: boolean;

  @IsString()
  weatherCondition: string;

  @IsString()
  seasonality: string;

  @IsBoolean()
  festivalPeriod: boolean;

  @IsNumber()
  @Transform(({ value }: { value: any }) => Number(value))
  inventoryLevel: number;

  @IsNumber()
  @Transform(({ value }: { value: any }) => Number(value))
  competitorPricing: number;

  @IsNumber()
  @IsOptional()
  @Transform(({ value }: { value: any }) => Number(value))
  safetyStock?: number;

  @IsBoolean()
  @IsOptional()
  epidemic?: boolean;

  @IsNumber()
  @IsOptional()
  @Transform(({ value }: { value: any }) => (value !== undefined ? Number(value) : undefined))
  year?: number;

  @IsNumber()
  @IsOptional()
  @Transform(({ value }: { value: any }) => (value !== undefined ? Number(value) : undefined))
  month?: number;

  @IsNumber()
  @IsOptional()
  @Transform(({ value }: { value: any }) => (value !== undefined ? Number(value) : undefined))
  dayOfWeek?: number;
}
