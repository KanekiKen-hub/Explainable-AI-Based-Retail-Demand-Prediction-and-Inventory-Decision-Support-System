import { ConflictException, NotFoundException } from '@nestjs/common';
import { PurchaseOrderStatus } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { GetInventoryIntelligenceQueryDto } from './dto/get-inventory-intelligence-query.dto.js';
import { InventoryService } from './inventory.service.js';

describe('InventoryService', () => {
  const sampleInventoryRow = {
    id: 'inv-1',
    productId: 'P0001',
    storeId: 'S001',
    currentStock: 45,
    reorderLevel: 30,
    safetyStock: '20.00',
    lastUpdatedAt: new Date('2026-11-28T00:00:00Z'),
    product: {
      id: 'P0001',
      name: 'Smartphone Ultra 5G',
      category: 'Electronics',
      sku: 'P0001',
      unitPrice: '799.00',
      active: true,
    },
    store: {
      id: 'S001',
      name: 'Downtown Flagship Store',
      region: 'North',
      location: 'Metropolitan Hub',
      active: true,
    },
  };

  function createPrismaMock() {
    const tx = {
      inventory: {
        findUnique: vi.fn().mockResolvedValue(sampleInventoryRow),
        update: vi.fn().mockResolvedValue(sampleInventoryRow),
        create: vi.fn().mockResolvedValue(sampleInventoryRow),
      },
    };
    return {
      product: { findUnique: vi.fn().mockResolvedValue(sampleInventoryRow.product) },
      store: { findUnique: vi.fn().mockResolvedValue(sampleInventoryRow.store) },
      inventory: {
        findMany: vi.fn().mockResolvedValue([sampleInventoryRow]),
        findUnique: vi.fn().mockResolvedValue(sampleInventoryRow),
      },
      predictionHistory: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      purchaseOrderItem: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      $transaction: vi.fn(async (fn: (client: any) => Promise<any>) => fn(tx)),
      _tx: tx,
    } as any;
  }

  it('lists all inventory with product and store metadata serialized', async () => {
    const prisma = createPrismaMock();
    const list = await new InventoryService(prisma).getAll({ storeId: 'S001' });

    expect(list).toHaveLength(1);
    expect(list[0].safetyStock).toBe(20);
    expect(list[0].product?.name).toBe('Smartphone Ultra 5G');
    expect(list[0].product?.unitPrice).toBe(799);
    expect(list[0].store?.region).toBe('North');
  });

  it('throws NotFoundException for missing inventory pair or missing product/store', async () => {
    const prisma = createPrismaMock();
    const service = new InventoryService(prisma);

    prisma.inventory.findUnique.mockResolvedValueOnce(null);
    await expect(service.getPair('P0001', 'S002')).rejects.toThrow(NotFoundException);

    prisma.product.findUnique.mockResolvedValueOnce(null);
    await expect(service.getByProduct('P9999')).rejects.toThrow(NotFoundException);

    prisma.store.findUnique.mockResolvedValueOnce(null);
    await expect(service.getByStore('S999')).rejects.toThrow(NotFoundException);
  });

  it('enforces currentStock when creating a new inventory pair and updates existing pairs atomically', async () => {
    const prisma = createPrismaMock();
    const service = new InventoryService(prisma);

    // Update existing pair without requiring currentStock
    prisma._tx.inventory.findUnique.mockResolvedValueOnce(sampleInventoryRow);
    await service.upsertPair('P0001', 'S001', { safetyStock: 25 });
    expect(prisma._tx.inventory.update).toHaveBeenCalled();

    // Missing currentStock when pair does not exist -> ConflictException
    prisma._tx.inventory.findUnique.mockResolvedValueOnce(null);
    await expect(service.upsertPair('P0001', 'S002', { safetyStock: 25 })).rejects.toThrow(
      ConflictException,
    );

    // Creating a new pair with currentStock succeeds
    prisma._tx.inventory.findUnique.mockResolvedValueOnce(null);
    await service.upsertPair('P0001', 'S002', { currentStock: 60, reorderLevel: 20 });
    expect(prisma._tx.inventory.create).toHaveBeenCalled();
  });

  it('computes empty inventory intelligence safely and validates query filters', async () => {
    const prisma = createPrismaMock();
    prisma.inventory.findMany.mockResolvedValueOnce([]);
    const service = new InventoryService(prisma);

    const res = await service.getIntelligence({});
    expect(res.totalCount).toBe(0);
    expect(res.items).toEqual([]);
    expect(res.summary.totalPositions).toBe(0);
    expect(res.summary.totalUnitsInStock).toBe(0);

    const badStatus = plainToInstance(GetInventoryIntelligenceQueryDto, {
      status: 'INVALID_STATUS',
    });
    expect((await validate(badStatus)).length).toBeGreaterThan(0);

    const badSort = plainToInstance(GetInventoryIntelligenceQueryDto, {
      sortBy: 'random_order',
    });
    expect((await validate(badSort)).length).toBeGreaterThan(0);
  });

  it('computes unified position math (40 + 30 vs 100 + 20 => orig 80, eff 70, rem 50), store isolation, and status rules', async () => {
    const prisma = createPrismaMock();
    prisma.inventory.findMany.mockResolvedValueOnce([
      // 1. Store S001 P0001: 40 stock, 20 safety, 100 pred, 30 incoming => orig 80, eff 70, rem 50
      {
        ...sampleInventoryRow,
        id: 'inv-s1-p1',
        productId: 'P0001',
        storeId: 'S001',
        currentStock: 40,
        reorderLevel: null,
        safetyStock: '20.00',
      },
      // 2. Store S002 P0001 (store isolation test): 120 stock, no forecast, no incoming, no min threshold => NO_FORECAST
      {
        ...sampleInventoryRow,
        id: 'inv-s2-p1',
        productId: 'P0001',
        storeId: 'S002',
        currentStock: 120,
        reorderLevel: null,
        safetyStock: null,
        store: { id: 'S002', name: 'Suburban Mall', region: 'South', location: 'South', active: true },
      },
      // 3. Zero stock without prediction => OUT_OF_STOCK, no fabricated replenishment
      {
        ...sampleInventoryRow,
        id: 'inv-s1-p2',
        productId: 'P0002',
        storeId: 'S001',
        currentStock: 0,
        reorderLevel: null,
        safetyStock: null,
        product: { id: 'P0002', name: 'Earbuds', category: 'Electronics', sku: 'P0002', unitPrice: '129.00', active: true },
      },
      // 4. Low stock by configured reorderLevel without incoming PO
      {
        ...sampleInventoryRow,
        id: 'inv-s1-p3',
        productId: 'P0003',
        storeId: 'S001',
        currentStock: 8,
        reorderLevel: 15,
        safetyStock: null,
        product: { id: 'P0003', name: 'TV 55', category: 'Electronics', sku: 'P0003', unitPrice: '499.00', active: true },
      },
      // 5. Adequately stocked with valid prediction
      {
        ...sampleInventoryRow,
        id: 'inv-s1-p4',
        productId: 'P0004',
        storeId: 'S001',
        currentStock: 150,
        reorderLevel: 20,
        safetyStock: '20.00',
        product: { id: 'P0004', name: 'T-Shirt', category: 'Clothing', sku: 'P0004', unitPrice: '24.00', active: true },
      },
    ]);

    prisma.predictionHistory.findMany.mockResolvedValueOnce([
      {
        id: 'pred-s1-p1',
        productId: 'P0001',
        storeId: 'S001',
        forecastDate: new Date('2023-08-31T00:00:00Z'),
        predictedDemand: '100.0000',
        rawPredictedDemand: '100.000000',
        currentInventory: 40,
        safetyStock: '20.00',
        safetyStockSource: 'USER_PROVIDED',
        recommendedOrderQty: 80,
        modelIdentifier: 'random_forest_demand_model.pkl',
        explanationSnapshot: { baseValue: 80, features: [] },
        createdAt: new Date('2026-12-01T12:00:00Z'),
        product: sampleInventoryRow.product,
        store: sampleInventoryRow.store,
      },
      {
        id: 'pred-s1-p4',
        productId: 'P0004',
        storeId: 'S001',
        forecastDate: new Date('2023-08-31T00:00:00Z'),
        predictedDemand: '60.0000',
        rawPredictedDemand: '60.000000',
        currentInventory: 150,
        safetyStock: '20.00',
        safetyStockSource: 'USER_PROVIDED',
        recommendedOrderQty: 0,
        modelIdentifier: 'random_forest_demand_model.pkl',
        explanationSnapshot: null,
        createdAt: new Date('2026-12-01T12:00:00Z'),
        product: { id: 'P0004', name: 'T-Shirt', category: 'Clothing', sku: 'P0004', unitPrice: '24.00', active: true },
        store: sampleInventoryRow.store,
      },
      // 6. Orphan prediction missing Inventory record -> INSUFFICIENT_DATA with currentStock: null
      {
        id: 'pred-missing-inv',
        productId: 'P0005',
        storeId: 'S001',
        forecastDate: new Date('2023-08-31T00:00:00Z'),
        predictedDemand: '70.0000',
        rawPredictedDemand: '70.000000',
        currentInventory: 10,
        safetyStock: null,
        safetyStockSource: 'CONFIGURED_FALLBACK',
        recommendedOrderQty: 80,
        modelIdentifier: 'random_forest_demand_model.pkl',
        explanationSnapshot: null,
        createdAt: new Date('2026-12-01T12:00:00Z'),
        product: { id: 'P0005', name: 'Jeans', category: 'Clothing', sku: 'P0005', unitPrice: '59.00', active: true },
        store: sampleInventoryRow.store,
      },
    ]);

    // Multiple POs: APPROVED (+10) + PARTIALLY_RECEIVED (35-15 = +20) => +30 total for P0001@S001
    prisma.purchaseOrderItem.findMany.mockResolvedValueOnce([
      {
        productId: 'P0001',
        orderedQuantity: 10,
        receivedQuantity: 0,
        product: sampleInventoryRow.product,
        purchaseOrder: {
          id: 'po-app',
          poNumber: 'PO-1',
          storeId: 'S001',
          status: PurchaseOrderStatus.APPROVED,
          expectedDeliveryDate: null,
          store: sampleInventoryRow.store,
        },
      },
      {
        productId: 'P0001',
        orderedQuantity: 35,
        receivedQuantity: 15,
        product: sampleInventoryRow.product,
        purchaseOrder: {
          id: 'po-part',
          poNumber: 'PO-2',
          storeId: 'S001',
          status: PurchaseOrderStatus.PARTIALLY_RECEIVED,
          expectedDeliveryDate: null,
          store: sampleInventoryRow.store,
        },
      },
    ]);

    const res = await new InventoryService(prisma).getIntelligence({});
    expect(res.totalCount).toBe(6);

    const byKey = new Map(res.items.map((it) => [`${it.productId}::${it.storeId}`, it]));
    const s1p1 = byKey.get('P0001::S001')!;
    expect(s1p1.currentStock).toBe(40);
    expect(s1p1.originalRecommendedOrderQty).toBe(80);
    expect(s1p1.incomingOrderQty).toBe(30);
    expect(s1p1.effectiveAvailableStock).toBe(70);
    expect(s1p1.inventoryPosition).toBe(70);
    expect(s1p1.remainingReplenishment).toBe(50);
    expect(s1p1.status).toBe('REPLENISHMENT_REQUIRED');
    expect(s1p1.hasExplanation).toBe(true);

    // Store S002 isolated from S001 prediction & PO
    const s2p1 = byKey.get('P0001::S002')!;
    expect(s2p1.predictedDemand).toBeNull();
    expect(s2p1.incomingOrderQty).toBe(0);
    expect(s2p1.status).toBe('NO_FORECAST');

    const s1p2 = byKey.get('P0002::S001')!;
    expect(s1p2.status).toBe('OUT_OF_STOCK');
    expect(s1p2.originalRecommendedOrderQty).toBeNull();
    expect(s1p2.remainingReplenishment).toBeNull();

    const s1p3 = byKey.get('P0003::S001')!;
    expect(s1p3.status).toBe('LOW_STOCK');

    const s1p4 = byKey.get('P0004::S001')!;
    expect(s1p4.status).toBe('ADEQUATE_STOCK');
    expect(s1p4.hasExplanation).toBe(false);

    const s1p5 = byKey.get('P0005::S001')!;
    expect(s1p5.missingInventory).toBe(true);
    expect(s1p5.currentStock).toBeNull();
    expect(s1p5.remainingReplenishment).toBeNull();
    expect(s1p5.status).toBe('INSUFFICIENT_DATA');

    expect(res.summary.totalOutstandingIncomingUnits).toBe(30);
    expect(res.summary.totalRemainingReplenishmentUnits).toBe(50);
  });
});
