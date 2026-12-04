import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { PurchaseOrderStatus } from '@prisma/client';
import { PurchaseOrdersService } from '../purchase-orders/purchase-orders.service.js';
import { GoodsReceiptsService } from './goods-receipts.service.js';

describe('GoodsReceiptsService', () => {
  function createDeps(poStatus: PurchaseOrderStatus = PurchaseOrderStatus.ORDERED, receivedQty = 0) {
    let currentStock = 45;
    let itemReceived = receivedQty;
    let poExists = true;
    const orderedQuantity = 50;

    const tx = {
      $executeRaw: vi.fn().mockResolvedValue(1),
      $queryRaw: vi.fn(async (strings: TemplateStringsArray, ...values: any[]) => {
        const sql = strings.join(' ');
        if (sql.includes('FROM "PurchaseOrder"')) {
          return poExists ? [{ id: 'po-1' }] : [];
        }
        if (sql.includes('FROM "PurchaseOrderItem"')) {
          return [{ id: 'poi-1' }];
        }
        if (sql.includes('UPDATE "PurchaseOrderItem"')) {
          const qty = Number(values[0]);
          if (itemReceived + qty > orderedQuantity) {
            return [];
          }
          itemReceived += qty;
          return [{ receivedQuantity: itemReceived }];
        }
        if (sql.includes('UPDATE "Inventory"')) {
          const qty = Number(values[0]);
          currentStock += qty;
          return [{ newStock: currentStock }];
        }
        return [];
      }),
      purchaseOrder: {
        findUnique: vi.fn(async () =>
          poExists
            ? {
                id: 'po-1',
                poNumber: 'PO-20261201-ABCDEF',
                supplierId: 'SUP-001',
                storeId: 'S001',
                status: poStatus,
                items: [
                  {
                    id: 'poi-1',
                    purchaseOrderId: 'po-1',
                    productId: 'P0001',
                    orderedQuantity,
                    receivedQuantity: itemReceived,
                  },
                ],
              }
            : null,
        ),
        update: vi.fn(async ({ data }: { data: any }) => ({
          id: 'po-1',
          poNumber: 'PO-20261201-ABCDEF',
          supplierId: 'SUP-001',
          storeId: 'S001',
          predictionId: null,
          totalAmount: '0',
          status: data.status,
          items: [
            {
              id: 'poi-1',
              purchaseOrderId: 'po-1',
              productId: 'P0001',
              orderedQuantity,
              receivedQuantity: itemReceived,
              unitPrice: null,
              lineTotal: '0',
            },
          ],
          receipts: [],
        })),
      },
      goodsReceipt: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn(async ({ data }: { data: any }) => ({
          id: 'gr-1',
          ...data,
          items: data.items.create,
        })),
      },
      purchaseOrderItem: {
        findMany: vi.fn(async () => [
          {
            id: 'poi-1',
            orderedQuantity,
            receivedQuantity: itemReceived,
          },
        ]),
      },
    };
    const prisma: any = {
      $transaction: vi.fn(async (fn: (client: any) => Promise<any>) => fn(tx)),
    };
    const poService = new PurchaseOrdersService(prisma);
    return {
      prisma,
      tx,
      service: new GoodsReceiptsService(prisma, poService),
      getStock: () => currentStock,
      setMissingPo: () => {
        poExists = false;
      },
    };
  }

  it('processes partial and full receipts atomically and updates inventory and PO status', async () => {
    const { service, getStock } = createDeps(PurchaseOrderStatus.ORDERED, 0);

    const partial = await service.receive('po-1', {
      idempotencyKey: 'req-1',
      items: [{ productId: 'P0001', quantityReceived: 20 }],
    });
    expect(partial.purchaseOrder.status).toBe(PurchaseOrderStatus.PARTIALLY_RECEIVED);
    expect(partial.receipt.items[0].previousStock).toBe(45);
    expect(partial.receipt.items[0].newStock).toBe(65);
    expect(getStock()).toBe(65);
  });

  it('marks PO RECEIVED on full receipt and prevents over-receiving', async () => {
    const { service, getStock } = createDeps(PurchaseOrderStatus.PARTIALLY_RECEIVED, 20);

    await expect(
      service.receive('po-1', {
        items: [{ productId: 'P0001', quantityReceived: 31 }],
      }),
    ).rejects.toThrow(BadRequestException);
    expect(getStock()).toBe(45);

    const full = await service.receive('po-1', {
      idempotencyKey: 'req-2',
      items: [{ productId: 'P0001', quantityReceived: 30 }],
    });
    expect(full.purchaseOrder.status).toBe(PurchaseOrderStatus.RECEIVED);
    expect(getStock()).toBe(75);
  });

  it('rejects duplicate receipt requests by idempotencyKey and blocks draft/cancelled/received POs', async () => {
    const { service, tx, getStock } = createDeps(PurchaseOrderStatus.ORDERED, 0);
    tx.goodsReceipt.findUnique.mockResolvedValueOnce({ id: 'gr-existing' });

    await expect(
      service.receive('po-1', {
        idempotencyKey: 'dup-key',
        items: [{ productId: 'P0001', quantityReceived: 10 }],
      }),
    ).rejects.toThrow(ConflictException);
    expect(getStock()).toBe(45);

    for (const status of [
      PurchaseOrderStatus.DRAFT,
      PurchaseOrderStatus.APPROVED,
      PurchaseOrderStatus.CANCELLED,
      PurchaseOrderStatus.RECEIVED,
    ]) {
      const blocked = createDeps(status, 0);
      await expect(
        blocked.service.receive('po-1', {
          items: [{ productId: 'P0001', quantityReceived: 10 }],
        }),
      ).rejects.toThrow(ConflictException);
      expect(blocked.getStock()).toBe(45);
    }

    const missing = createDeps(PurchaseOrderStatus.ORDERED, 0);
    missing.setMissingPo();
    await expect(
      missing.service.receive('po-missing', {
        items: [{ productId: 'P0001', quantityReceived: 10 }],
      }),
    ).rejects.toThrow(NotFoundException);
  });
});
