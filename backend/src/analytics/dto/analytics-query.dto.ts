import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString } from 'class-validator';

export const ANALYTICS_RANGES = ['7d', '30d', '90d', 'all'] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export const ANALYTICS_GRANULARITIES = ['day', 'week', 'month'] as const;
export type AnalyticsGranularity = (typeof ANALYTICS_GRANULARITIES)[number];

const trimToUndefined = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

export class AnalyticsQueryDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @IsIn(ANALYTICS_RANGES)
  range?: AnalyticsRange = '30d';

  @IsOptional()
  @Transform(trimToUndefined)
  @IsString()
  from?: string;

  @IsOptional()
  @Transform(trimToUndefined)
  @IsString()
  to?: string;

  @IsOptional()
  @Transform(trimToUndefined)
  @IsString()
  storeId?: string;

  @IsOptional()
  @Transform(trimToUndefined)
  @IsString()
  category?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @IsIn(ANALYTICS_GRANULARITIES)
  granularity?: AnalyticsGranularity = 'day';
}
