import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { PurchaseOrderStatus } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreatePurchaseOrderDto } from './dto/create-purchase-order.dto.js';
import { PurchaseOrdersService } from './purchase-orders.service.js';

describe('PurchaseOrdersService', () => {
  const sampleSupplier = {
    id: 'SUP-001',
    name: 'Global Electronics Wholesale',
    leadTimeDays: 5,
    active: true,
  };
  const sampleStore = {
    id: 'S001',
    name: 'Downtown Flagship Store',
    region: 'North',
    active: true,
  };
  const sampleProduct = {
    id: 'P0001',
    name: 'Smartphone Ultra 5G',
    category: 'Electronics',
    sku: 'P0001',
    unitPrice: '799.00',
    active: true,
  };
  const sampleProductSupplier = {
    id: 'ps-1',
    productId: 'P0001',
    supplierId: 'SUP-001',
    unitPrice: '520.00',
    leadTimeDays: 4,
    active: true,
  };
  const samplePrediction = {
    id: 'pred-1',
    productId: 'P0001',
    storeId: 'S001',
    forecastDate: new Date('2023-08-31T00:00:00Z'),
    predictedDemand: '100.0000',
    rawPredictedDemand: '100.250000',
    currentInventory: 45,
    safetyStock: '20.00',
    safetyStockSource: 'USER_PROVIDED',
    recommendedOrderQty: 76,
    modelIdentifier: 'random_forest_demand_model.pkl',
    createdAt: new Date('2026-12-01T00:00:00Z'),
  };

  function createPrismaMock() {
    let createdPayload: any = null;
    const tx = {
      supplier: { findUnique: vi.fn().mockResolvedValue(sampleSupplier) },
      store: { findUnique: vi.fn().mockResolvedValue(sampleStore) },
      predictionHistory: { findUnique: vi.fn().mockResolvedValue(samplePrediction) },
      product: { findUnique: vi.fn().mockResolvedValue(sampleProduct) },
      productSupplier: { findUnique: vi.fn().mockResolvedValue(sampleProductSupplier) },
      purchaseOrder: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'po-1',
          poNumber: 'PO-20261201-ABCDEF',
          supplierId: 'SUP-001',
          storeId: 'S001',
          predictionId: 'pred-1',
          status: PurchaseOrderStatus.DRAFT,
          totalAmount: '52000.00',
          supplier: sampleSupplier,
          store: sampleStore,
          items: [{ productId: 'P0001', product: sampleProduct }],
          receipts: [],
        }),
        create: vi.fn(async ({ data }: { data: any }) => {
          createdPayload = data;
          return {
            id: 'po-1',
            ...data,
            items: data.items.create.map((it: any, idx: number) => ({
              id: `poi-${idx}`,
              purchaseOrderId: 'po-1',
              receivedQuantity: 0,
              ...it,
            })),
            receipts: [],
            supplier: sampleSupplier,
            store: sampleStore,
            prediction: samplePrediction,
          };
        }),
        update: vi.fn(async ({ data }: { data: any }) => ({
          id: 'po-1',
          poNumber: 'PO-20261201-ABCDEF',
          supplierId: 'SUP-001',
          storeId: 'S001',
          predictionId: 'pred-1',
          totalAmount: '52000.00',
          ...data,
          items: [],
          receipts: [],
        })),
      },
    };
    return {
      $transaction: vi.fn(async (fn: (client: any) => Promise<any>) => fn(tx)),
      _tx: tx,
      getCreatedPayload: () => createdPayload,
    } as any;
  }

  it('creates a prediction-linked PO preserving ML recommendedQuantity separately from manual orderedQuantity', async () => {
    const prisma = createPrismaMock();
    const service = new PurchaseOrdersService(prisma);

    const po = await service.create({
      supplierId: 'SUP-001',
      storeId: 'S001',
      predictionId: 'pred-1',
      items: [{ productId: 'P0001', orderedQuantity: 100 }],
    });

    expect(po.status).toBe(PurchaseOrderStatus.DRAFT);
    expect(po.predictionId).toBe('pred-1');
    expect(po.predictionSnapshot.recommendedOrderQty).toBe(76);
    expect(po.items[0].recommendedQuantity).toBe(76);
    expect(po.items[0].orderedQuantity).toBe(100);
    expect(po.items[0].unitPrice).toBe(520);
    expect(po.items[0].lineTotal).toBe(52000);
    expect(po.totalAmount).toBe(52000);
    expect(po.expectedDeliveryDate).toBeInstanceOf(Date);
  });

  it('rejects missing/empty/invalid predictionId and mismatched store/product or inactive supplier links', async () => {
    const missingPredDto = plainToInstance(CreatePurchaseOrderDto, {
      supplierId: 'SUP-001',
      storeId: 'S001',
      items: [{ productId: 'P0001', orderedQuantity: 10 }],
    });
    expect((await validate(missingPredDto)).length).toBeGreaterThan(0);

    const blankPredDto = plainToInstance(CreatePurchaseOrderDto, {
      supplierId: 'SUP-001',
      storeId: 'S001',
      predictionId: '   ',
      items: [{ productId: 'P0001', orderedQuantity: 10 }],
    });
    expect((await validate(blankPredDto)).length).toBeGreaterThan(0);

    const prisma = createPrismaMock();
    const service = new PurchaseOrdersService(prisma);

    await expect(
      service.create({
        supplierId: 'SUP-001',
        storeId: 'S001',
        predictionId: '',
        items: [{ productId: 'P0001', orderedQuantity: 10 }],
      }),
    ).rejects.toThrow(BadRequestException);

    prisma._tx.productSupplier.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.create({
        supplierId: 'SUP-001',
        storeId: 'S001',
        predictionId: 'pred-1',
        items: [{ productId: 'P0001', orderedQuantity: 10 }],
      }),
    ).rejects.toThrow(BadRequestException);

    prisma._tx.predictionHistory.findUnique.mockResolvedValueOnce({
      ...samplePrediction,
      storeId: 'S002',
    });
    await expect(
      service.create({
        supplierId: 'SUP-001',
        storeId: 'S001',
        predictionId: 'pred-1',
        items: [{ productId: 'P0001', orderedQuantity: 10 }],
      }),
    ).rejects.toThrow(BadRequestException);

    prisma._tx.predictionHistory.findUnique.mockResolvedValueOnce({
      ...samplePrediction,
      productId: 'P0002',
    });
    await expect(
      service.create({
        supplierId: 'SUP-001',
        storeId: 'S001',
        predictionId: 'pred-1',
        items: [{ productId: 'P0001', orderedQuantity: 10 }],
      }),
    ).rejects.toThrow(BadRequestException);

    prisma._tx.predictionHistory.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.create({
        supplierId: 'SUP-001',
        storeId: 'S001',
        predictionId: 'pred-missing',
        items: [{ productId: 'P0001', orderedQuantity: 10 }],
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('enforces valid lifecycle transitions and blocks invalid transitions or deactivated supplier approvals', async () => {
    const prisma = createPrismaMock();
    const service = new PurchaseOrdersService(prisma);

    const approved = await service.approve('po-1');
    expect(approved.status).toBe(PurchaseOrderStatus.APPROVED);

    // Deactivated supplier cannot approve a DRAFT PO (L-01)
    prisma._tx.purchaseOrder.findUnique.mockResolvedValueOnce({
      id: 'po-1',
      supplierId: 'SUP-001',
      storeId: 'S001',
      status: PurchaseOrderStatus.DRAFT,
      supplier: { ...sampleSupplier, active: false },
      store: sampleStore,
      items: [{ productId: 'P0001', product: sampleProduct }],
    });
    await expect(service.approve('po-1')).rejects.toThrow(BadRequestException);

    // DRAFT -> ORDERED must fail
    prisma._tx.purchaseOrder.findUnique.mockResolvedValueOnce({
      id: 'po-1',
      status: PurchaseOrderStatus.DRAFT,
    });
    await expect(service.markOrdered('po-1')).rejects.toThrow(ConflictException);

    // DRAFT -> RECEIVED manual jump must fail
    prisma._tx.purchaseOrder.findUnique.mockResolvedValueOnce({
      id: 'po-1',
      status: PurchaseOrderStatus.DRAFT,
    });
    await expect(
      service.transitionStatus('po-1', PurchaseOrderStatus.RECEIVED),
    ).rejects.toThrow(ConflictException);

    // ORDERED -> CANCELLED must fail
    prisma._tx.purchaseOrder.findUnique.mockResolvedValueOnce({
      id: 'po-1',
      status: PurchaseOrderStatus.ORDERED,
    });
    await expect(service.cancel('po-1')).rejects.toThrow(ConflictException);

    // CANCELLED -> APPROVED must fail
    prisma._tx.purchaseOrder.findUnique.mockResolvedValueOnce({
      id: 'po-1',
      status: PurchaseOrderStatus.CANCELLED,
    });
    await expect(service.approve('po-1')).rejects.toThrow(ConflictException);
  });
});
