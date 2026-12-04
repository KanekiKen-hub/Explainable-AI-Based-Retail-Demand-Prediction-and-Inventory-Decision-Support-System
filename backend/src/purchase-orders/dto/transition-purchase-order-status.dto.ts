import { PurchaseOrderStatus } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class TransitionPurchaseOrderStatusDto {
  @IsEnum(PurchaseOrderStatus)
  status: PurchaseOrderStatus;
}
