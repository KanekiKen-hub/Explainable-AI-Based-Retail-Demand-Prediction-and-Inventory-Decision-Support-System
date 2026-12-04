import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, PurchaseOrderStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  PURCHASE_ORDER_INCLUDE,
  PurchaseOrdersService,
} from '../purchase-orders/purchase-orders.service.js';
import { ReceiveGoodsDto } from './dto/receive-goods.dto.js';

const RECEIVABLE_STATUSES = new Set<PurchaseOrderStatus>([
  PurchaseOrderStatus.ORDERED,
  PurchaseOrderStatus.PARTIALLY_RECEIVED,
]);

@Injectable()
export class GoodsReceiptsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly purchaseOrdersService: PurchaseOrdersService,
  ) {}

  async list(purchaseOrderId?: string) {
    const receipts = await this.prisma.goodsReceipt.findMany({
      where: purchaseOrderId ? { purchaseOrderId } : undefined,
      include: {
        purchaseOrder: {
          select: {
            id: true,
            poNumber: true,
            supplierId: true,
            storeId: true,
            status: true,
          },
        },
        items: {
          include: {
            product: {
              select: { id: true, name: true, category: true },
            },
          },
          orderBy: { productId: 'asc' },
        },
      },
      orderBy: { receivedAt: 'desc' },
    });
    return receipts;
  }

  async receive(purchaseOrderId: string, dto: ReceiveGoodsDto) {
    const seenProducts = new Set<string>();
    for (const item of dto.items) {
      if (seenProducts.has(item.productId)) {
        throw new BadRequestException(
          `Duplicate product ${item.productId} in goods receipt items.`,
        );
      }
      seenProducts.add(item.productId);
    }

    // Deterministic product ordering guarantees deadlock-free row lock acquisition across concurrent transactions.
    const sortedItems = [...dto.items].sort((a, b) =>
      a.productId.localeCompare(b.productId),
    );

    try {
      const result = await this.prisma.$transaction(
        async (tx) => {
          // Lock the parent PurchaseOrder row first so concurrent receipts for the same PO serialize cleanly.
          const lockedOrders = await tx.$queryRaw<Array<{ id: string }>>`
            SELECT "id" FROM "PurchaseOrder" WHERE "id" = ${purchaseOrderId} FOR UPDATE
          `;
          if (lockedOrders.length === 0) {
            throw new NotFoundException(
              `Purchase order ${purchaseOrderId} was not found.`,
            );
          }

          await tx.$queryRaw<Array<{ id: string }>>`
            SELECT "id" FROM "PurchaseOrderItem"
            WHERE "purchaseOrderId" = ${purchaseOrderId}
            ORDER BY "productId" ASC
            FOR UPDATE
          `;

          const po = await tx.purchaseOrder.findUnique({
            where: { id: purchaseOrderId },
            include: { items: true },
          });
          if (!po) {
            throw new NotFoundException(
              `Purchase order ${purchaseOrderId} was not found.`,
            );
          }

          if (!RECEIVABLE_STATUSES.has(po.status)) {
            throw new ConflictException(
              `Purchase order ${po.poNumber} has status ${po.status} and cannot receive goods.`,
            );
          }

          if (dto.idempotencyKey) {
            const existingReceipt = await tx.goodsReceipt.findUnique({
              where: {
                purchaseOrderId_idempotencyKey: {
                  purchaseOrderId,
                  idempotencyKey: dto.idempotencyKey,
                },
              },
            });
            if (existingReceipt) {
              throw new ConflictException(
                `Duplicate goods receipt request detected for key "${dto.idempotencyKey}".`,
              );
            }
          }

          const itemMap = new Map<string, any>(
            po.items.map((item: any) => [item.productId, item]),
          );

          const receiptItemsToCreate: Array<{
            purchaseOrderItemId: string;
            productId: string;
            quantityReceived: number;
            previousStock: number;
            newStock: number;
          }> = [];

          for (const receivedItem of sortedItems) {
            const poItem = itemMap.get(receivedItem.productId);
            if (!poItem) {
              throw new BadRequestException(
                `Product ${receivedItem.productId} is not part of purchase order ${po.poNumber}.`,
              );
            }

            const outstanding =
              poItem.orderedQuantity - poItem.receivedQuantity;
            if (receivedItem.quantityReceived > outstanding) {
              throw new BadRequestException(
                `Cannot receive ${receivedItem.quantityReceived} units for ${receivedItem.productId}; only ${outstanding} outstanding.`,
              );
            }

            const updatedPoItems = await tx.$queryRaw<
              Array<{ receivedQuantity: number }>
            >`
              UPDATE "PurchaseOrderItem"
              SET "receivedQuantity" = "receivedQuantity" + ${receivedItem.quantityReceived},
                  "updatedAt" = NOW()
              WHERE "id" = ${poItem.id}
                AND ("receivedQuantity" + ${receivedItem.quantityReceived}) <= "orderedQuantity"
              RETURNING "receivedQuantity"
            `;
            if (updatedPoItems.length === 0) {
              throw new BadRequestException(
                `Cannot receive ${receivedItem.quantityReceived} units for ${receivedItem.productId}; only ${outstanding} outstanding.`,
              );
            }

            await tx.$executeRaw`
              INSERT INTO "Inventory" ("id", "productId", "storeId", "currentStock", "lastUpdatedAt")
              VALUES (${randomUUID()}, ${receivedItem.productId}, ${po.storeId}, 0, NOW())
              ON CONFLICT ("productId", "storeId") DO NOTHING
            `;

            const updatedInventory = await tx.$queryRaw<
              Array<{ newStock: number }>
            >`
              UPDATE "Inventory"
              SET "currentStock" = "currentStock" + ${receivedItem.quantityReceived},
                  "lastUpdatedAt" = NOW()
              WHERE "productId" = ${receivedItem.productId}
                AND "storeId" = ${po.storeId}
              RETURNING "currentStock" AS "newStock"
            `;
            if (updatedInventory.length === 0) {
              throw new BadRequestException(
                `Unable to update inventory for product ${receivedItem.productId} at store ${po.storeId}.`,
              );
            }

            const newStock = Number(updatedInventory[0].newStock);
            const previousStock = newStock - receivedItem.quantityReceived;

            receiptItemsToCreate.push({
              purchaseOrderItemId: poItem.id,
              productId: receivedItem.productId,
              quantityReceived: receivedItem.quantityReceived,
              previousStock,
              newStock,
            });
          }

          const receipt = await tx.goodsReceipt.create({
            data: {
              purchaseOrderId,
              idempotencyKey: dto.idempotencyKey ?? null,
              notes: dto.notes ?? null,
              items: {
                create: receiptItemsToCreate,
              },
            },
            include: {
              items: {
                include: {
                  product: { select: { id: true, name: true } },
                },
                orderBy: { productId: 'asc' },
              },
            },
          });

          const updatedItems = await tx.purchaseOrderItem.findMany({
            where: { purchaseOrderId },
          });
          const allReceived = updatedItems.every(
            (item: any) => item.receivedQuantity >= item.orderedQuantity,
          );
          const nextStatus = allReceived
            ? PurchaseOrderStatus.RECEIVED
            : PurchaseOrderStatus.PARTIALLY_RECEIVED;

          const updatedPo = await tx.purchaseOrder.update({
            where: { id: purchaseOrderId },
            data: {
              status: nextStatus,
              ...(nextStatus === PurchaseOrderStatus.RECEIVED
                ? { receivedAt: new Date() }
                : {}),
            },
            include: PURCHASE_ORDER_INCLUDE,
          });

          return {
            receipt,
            purchaseOrder: this.purchaseOrdersService.serialize(updatedPo),
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );

      return result;
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new ConflictException(
          'Duplicate goods receipt request detected.',
        );
      }
      if (error?.code === 'P2034') {
        throw new ConflictException(
          'Concurrent goods receipt conflict detected. Please retry.',
        );
      }
      throw error;
    }
  }
}
