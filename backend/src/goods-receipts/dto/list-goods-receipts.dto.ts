import { Transform } from 'class-transformer';
import { IsOptional, IsString } from 'class-validator';

export class ListGoodsReceiptsQueryDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
  })
  @IsString()
  purchaseOrderId?: string;
}
