import { IsBoolean, IsIn, IsNumber, IsOptional, IsString, Matches, Min } from 'class-validator';

export class CreateProductDto {
  @IsString()
  @Matches(/^P\d{4}$/)
  id: string;

  @IsString()
  name: string;

  @IsIn(['Clothing', 'Electronics', 'Furniture', 'Groceries', 'Toys'])
  category: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsString()
  sku: string;

  @IsNumber()
  @Min(0)
  unitPrice: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  competitorPrice?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  predictionPrice?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  predictionCompetitorPrice?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
