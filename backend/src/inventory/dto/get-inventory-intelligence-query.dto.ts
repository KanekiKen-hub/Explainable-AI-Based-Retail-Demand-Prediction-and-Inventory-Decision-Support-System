import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString } from 'class-validator';

export const INVENTORY_INTELLIGENCE_STATUSES = [
  'OUT_OF_STOCK',
  'REPLENISHMENT_REQUIRED',
  'INCOMING_STOCK',
  'LOW_STOCK',
  'ADEQUATE_STOCK',
  'NO_FORECAST',
  'INSUFFICIENT_DATA',
] as const;

export type InventoryIntelligenceStatus =
  (typeof INVENTORY_INTELLIGENCE_STATUSES)[number];

export const INVENTORY_INTELLIGENCE_SORTS = [
  'default',
  'lowest_stock',
  'highest_replenishment',
  'highest_demand',
  'largest_incoming',
] as const;

export type InventoryIntelligenceSort =
  (typeof INVENTORY_INTELLIGENCE_SORTS)[number];

const emptyToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : typeof value === 'string' ? value.trim() : value;

export class GetInventoryIntelligenceQueryDto {
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  storeId?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  productId?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  category?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  @IsIn(INVENTORY_INTELLIGENCE_STATUSES)
  status?: InventoryIntelligenceStatus;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @IsIn(['true', 'false'])
  hasForecast?: 'true' | 'false';

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @IsIn(['true', 'false'])
  needsReplenishment?: 'true' | 'false';

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @IsIn(INVENTORY_INTELLIGENCE_SORTS)
  sortBy?: InventoryIntelligenceSort = 'default';
}
