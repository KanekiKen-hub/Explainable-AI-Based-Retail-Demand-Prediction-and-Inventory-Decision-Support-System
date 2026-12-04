import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

const emptyToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

export class ReceiveGoodsItemDto {
  @IsString()
  @Matches(/^P\d{4}$/)
  productId: string;

  @IsInt()
  @Min(1)
  quantityReceived: number;
}

export class ReceiveGoodsDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @Transform(emptyToUndefined)
  idempotencyKey?: string;

  @IsOptional()
  @IsString()
  @Transform(emptyToUndefined)
  notes?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReceiveGoodsItemDto)
  items: ReceiveGoodsItemDto[];
}
