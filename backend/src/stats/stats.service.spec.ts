import { BadRequestException } from '@nestjs/common';
import { PurchaseOrderStatus } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { InventoryService } from '../inventory/inventory.service.js';
import { GetStatsQueryDto } from './dto/get-stats-query.dto.js';
import { StatsService } from './stats.service.js';

function createStatsService(prisma: any) {
  return new StatsService(prisma, new InventoryService(prisma));
}

describe('StatsService', () => {
  it('returns zeroed metrics and empty arrays safely when database tables are empty', async () => {
    const prisma: any = {
      product: { count: vi.fn().mockResolvedValue(0) },
      store: { count: vi.fn().mockResolvedValue(0) },
      supplier: { count: vi.fn().mockResolvedValue(0) },
      inventory: { findMany: vi.fn().mockResolvedValue([]) },
      purchaseOrder: { groupBy: vi.fn().mockResolvedValue([]) },
      purchaseOrderItem: { findMany: vi.fn().mockResolvedValue([]) },
      predictionHistory: {
        count: vi.fn().mockResolvedValue(0),
        findMany: vi.fn().mockResolvedValue([]),
      },
    };

    const stats = await createStatsService(prisma).getStats({ range: '30d' });

    expect(stats.operational).toEqual({
      totalProducts: 0,
      activeProducts: 0,
      totalStores: 0,
      activeStores: 0,
      totalSuppliers: 0,
      activeSuppliers: 0,
      totalInventoryRecords: 0,
      totalUnitsInStock: 0,
      openPurchaseOrders: 0,
      incomingPurchaseOrders: 0,
      totalOutstandingOrderUnits: 0,
    });
    expect(stats.forecasts.totalPredictions).toBe(0);
    expect(stats.forecasts.avgPredictedDemand).toBeNull();
    expect(stats.forecasts.latestPredictionAt).toBeNull();
    expect(stats.forecasts.activityOverTime).toEqual([]);
    expect(stats.forecasts.demandByCategory).toEqual([]);
    expect(stats.inventorySummary.zeroStockCount).toBe(0);
    expect(stats.inventorySummary.replenishmentRequiredCount).toBe(0);
    expect(stats.inventoryOverview).toEqual([]);
  });

  it('aggregates active entities, open/partial PO outstanding units, forecasts, and unified inventory statuses accurately', async () => {
    const prisma: any = {
      product: {
        count: vi.fn().mockResolvedValueOnce(5).mockResolvedValueOnce(4),
      },
      store: {
        count: vi.fn().mockResolvedValueOnce(3).mockResolvedValueOnce(2),
      },
      supplier: {
        count: vi.fn().mockResolvedValueOnce(2).mockResolvedValueOnce(1),
      },
      inventory: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'inv-1',
            productId: 'P0001',
            storeId: 'S001',
            currentStock: 10,
            reorderLevel: 15,
            safetyStock: '20.00',
            lastUpdatedAt: new Date('2026-12-01T12:00:00Z'),
            product: {
              id: 'P0001',
              name: 'Smartphone Ultra 5G',
              sku: 'P0001',
              category: 'Electronics',
              unitPrice: '799.00',
              active: true,
            },
            store: {
              id: 'S001',
              name: 'Downtown Flagship',
              region: 'North',
              location: 'NYC',
              active: true,
            },
          },
          {
            id: 'inv-2',
            productId: 'P0002',
            storeId: 'S001',
            currentStock: 0,
            reorderLevel: null,
            safetyStock: null,
            lastUpdatedAt: new Date('2026-12-01T12:00:00Z'),
            product: {
              id: 'P0002',
              name: 'Wireless Earbuds',
              sku: 'P0002',
              category: 'Electronics',
              unitPrice: '129.00',
              active: true,
            },
            store: {
              id: 'S001',
              name: 'Downtown Flagship',
              region: 'North',
              location: 'NYC',
              active: true,
            },
          },
          {
            id: 'inv-3',
            productId: 'P0004',
            storeId: 'S002',
            currentStock: 200,
            reorderLevel: null,
            safetyStock: '15.00',
            lastUpdatedAt: new Date('2026-12-01T12:00:00Z'),
            product: {
              id: 'P0004',
              name: 'Classic Crew T-Shirt',
              sku: 'P0004',
              category: 'Clothing',
              unitPrice: '24.00',
              active: true,
            },
            store: {
              id: 'S002',
              name: 'Suburban Mall',
              region: 'South',
              location: 'Austin',
              active: true,
            },
          },
        ]),
      },
      purchaseOrder: {
        groupBy: vi.fn().mockResolvedValue([
          { status: PurchaseOrderStatus.DRAFT, _count: { _all: 1 } },
          { status: PurchaseOrderStatus.PARTIALLY_RECEIVED, _count: { _all: 1 } },
          { status: PurchaseOrderStatus.CANCELLED, _count: { _all: 2 } },
        ]),
      },
      purchaseOrderItem: {
        findMany: vi.fn().mockResolvedValue([
          {
            productId: 'P0001',
            orderedQuantity: 50,
            receivedQuantity: 20,
            product: {
              id: 'P0001',
              name: 'Smartphone Ultra 5G',
              sku: 'P0001',
              category: 'Electronics',
              unitPrice: '799.00',
              active: true,
            },
            purchaseOrder: {
              id: 'po-1',
              poNumber: 'PO-2026-0001',
              storeId: 'S001',
              status: PurchaseOrderStatus.PARTIALLY_RECEIVED,
              expectedDeliveryDate: null,
              store: {
                id: 'S001',
                name: 'Downtown Flagship',
                region: 'North',
                location: 'NYC',
                active: true,
              },
            },
          },
        ]),
      },
      predictionHistory: {
        count: vi.fn().mockResolvedValue(2),
        findMany: vi
          .fn()
          .mockResolvedValueOnce([
            {
              id: 'pred-1',
              productId: 'P0001',
              storeId: 'S001',
              predictedDemand: '80.0000',
              createdAt: new Date('2026-12-01T10:00:00Z'),
              product: { category: 'Electronics' },
            },
            {
              id: 'pred-2',
              productId: 'P0004',
              storeId: 'S002',
              predictedDemand: '40.0000',
              createdAt: new Date('2026-12-01T11:00:00Z'),
              product: { category: 'Clothing' },
            },
          ])
          .mockResolvedValueOnce([
            {
              id: 'pred-1',
              productId: 'P0001',
              storeId: 'S001',
              forecastDate: new Date('2023-08-31T00:00:00Z'),
              predictedDemand: '80.0000',
              rawPredictedDemand: '80.0000',
              currentInventory: 10,
              safetyStock: '20.00',
              safetyStockSource: 'USER_PROVIDED',
              recommendedOrderQty: 90,
              modelIdentifier: 'random_forest_demand_model.pkl',
              explanationSnapshot: { baseValue: 50, features: [] },
              createdAt: new Date('2026-12-01T10:00:00Z'),
            },
            {
              id: 'pred-2',
              productId: 'P0004',
              storeId: 'S002',
              forecastDate: new Date('2023-08-31T00:00:00Z'),
              predictedDemand: '40.0000',
              rawPredictedDemand: '40.0000',
              currentInventory: 200,
              safetyStock: '15.00',
              safetyStockSource: 'USER_PROVIDED',
              recommendedOrderQty: 0,
              modelIdentifier: 'random_forest_demand_model.pkl',
              explanationSnapshot: { baseValue: 30, features: [] },
              createdAt: new Date('2026-12-01T11:00:00Z'),
            },
          ]),
      },
    };

    const stats = await createStatsService(prisma).getStats({ range: 'all' });

    expect(stats.operational.totalProducts).toBe(5);
    expect(stats.operational.activeProducts).toBe(4);
    expect(stats.operational.activeStores).toBe(2);
    expect(stats.operational.activeSuppliers).toBe(1);
    expect(stats.operational.totalUnitsInStock).toBe(210);
    expect(stats.operational.openPurchaseOrders).toBe(2);
    expect(stats.operational.incomingPurchaseOrders).toBe(1);
    expect(stats.operational.totalOutstandingOrderUnits).toBe(30);

    expect(stats.forecasts.totalPredictions).toBe(2);
    expect(stats.forecasts.avgPredictedDemand).toBe(60);
    expect(stats.forecasts.demandByCategory).toHaveLength(2);

    expect(stats.inventorySummary.zeroStockCount).toBe(1);
    expect(stats.inventorySummary.replenishmentRequiredCount).toBe(1);
    expect(stats.inventorySummary.adequateStockCount).toBe(1);
    expect(stats.inventorySummary.totalOriginalRecommendedOrderUnits).toBe(90);
    expect(stats.inventorySummary.totalRemainingReplenishmentUnits).toBe(60);
    expect(stats.inventorySummary.totalRecommendedOrderUnits).toBe(60);

    const inv1 = stats.inventoryOverview.find((i) => i.productId === 'P0001');
    const inv2 = stats.inventoryOverview.find((i) => i.productId === 'P0002');
    const inv3 = stats.inventoryOverview.find((i) => i.productId === 'P0004');
    expect(inv1?.incomingOrderQty).toBe(30);
    expect(inv1?.effectiveAvailableStock).toBe(40);
    expect(inv1?.originalRecommendedOrderQty).toBe(90);
    expect(inv1?.remainingReplenishment).toBe(60);
    expect(inv1?.recommendedOrder).toBe(60);
    expect(inv1?.status).toBe('REPLENISHMENT_REQUIRED');
    expect(inv2?.status).toBe('OUT_OF_STOCK');
    expect(inv2?.remainingReplenishment).toBeNull();
    expect(inv3?.status).toBe('ADEQUATE_STOCK');
  });

  it('reconciles F-01 Scenarios A (no incoming), B (partial), and C (fully covered) identically with InventoryService', async () => {
    const makePrisma = (incomingItems: any[]) => ({
      product: { count: vi.fn().mockResolvedValue(1) },
      store: { count: vi.fn().mockResolvedValue(1) },
      supplier: { count: vi.fn().mockResolvedValue(1) },
      inventory: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'inv-f01',
            productId: 'P0001',
            storeId: 'S001',
            currentStock: 30,
            reorderLevel: 10,
            safetyStock: '20.00',
            lastUpdatedAt: new Date('2026-12-01T12:00:00Z'),
            product: {
              id: 'P0001',
              name: 'Smartphone Ultra 5G',
              sku: 'P0001',
              category: 'Electronics',
              unitPrice: '799.00',
              active: true,
            },
            store: {
              id: 'S001',
              name: 'Downtown Flagship',
              region: 'North',
              location: 'NYC',
              active: true,
            },
          },
        ]),
      },
      purchaseOrder: {
        groupBy: vi.fn().mockResolvedValue([]),
      },
      purchaseOrderItem: {
        findMany: vi.fn().mockImplementation(async (args?: any) => {
          const allowed = new Set<PurchaseOrderStatus>(
            args?.where?.purchaseOrder?.status?.in ?? [],
          );
          return incomingItems.filter((i) =>
            allowed.has(i.purchaseOrder.status),
          );
        }),
      },
      predictionHistory: {
        count: vi.fn().mockResolvedValue(1),
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'pred-f01',
            productId: 'P0001',
            storeId: 'S001',
            forecastDate: new Date('2023-08-31T00:00:00Z'),
            predictedDemand: '100.0000',
            rawPredictedDemand: '100.0000',
            currentInventory: 30,
            safetyStock: '20.00',
            safetyStockSource: 'USER_PROVIDED',
            recommendedOrderQty: 90,
            modelIdentifier: 'random_forest_demand_model.pkl',
            explanationSnapshot: { baseValue: 80, features: [] },
            createdAt: new Date('2026-12-01T12:00:00Z'),
            product: {
              id: 'P0001',
              name: 'Smartphone Ultra 5G',
              sku: 'P0001',
              category: 'Electronics',
              unitPrice: '799.00',
              active: true,
            },
            store: {
              id: 'S001',
              name: 'Downtown Flagship',
              region: 'North',
              location: 'NYC',
              active: true,
            },
          },
        ]),
      },
    });

    const poRef = (status: PurchaseOrderStatus, orderedQuantity: number, receivedQuantity = 0) => ({
      productId: 'P0001',
      orderedQuantity,
      receivedQuantity,
      product: {
        id: 'P0001',
        name: 'Smartphone Ultra 5G',
        sku: 'P0001',
        category: 'Electronics',
        unitPrice: '799.00',
        active: true,
      },
      purchaseOrder: {
        id: `po-${status}-${orderedQuantity}`,
        poNumber: `PO-${status}-${orderedQuantity}`,
        storeId: 'S001',
        status,
        expectedDeliveryDate: null,
        store: {
          id: 'S001',
          name: 'Downtown Flagship',
          region: 'North',
          location: 'NYC',
          active: true,
        },
      },
    });

    // Scenario A: Demand 100, Safety 20, Current 30, Incoming 0 (DRAFT/CANCELLED/RECEIVED excluded)
    const statsA = await createStatsService(
      makePrisma([
        poRef(PurchaseOrderStatus.DRAFT, 40, 0),
        poRef(PurchaseOrderStatus.CANCELLED, 40, 0),
        poRef(PurchaseOrderStatus.RECEIVED, 40, 40),
      ]),
    ).getStats({ range: 'all' });
    expect(statsA.inventorySummary.replenishmentRequiredCount).toBe(1);
    expect(statsA.inventoryOverview[0]).toMatchObject({
      incomingOrderQty: 0,
      effectiveAvailableStock: 30,
      originalRecommendedOrderQty: 90,
      remainingReplenishment: 90,
      status: 'REPLENISHMENT_REQUIRED',
    });

    // Scenario B: Partially covered — Incoming 50 (e.g. 60 ordered - 10 received on PARTIALLY_RECEIVED)
    const statsB = await createStatsService(
      makePrisma([poRef(PurchaseOrderStatus.PARTIALLY_RECEIVED, 60, 10)]),
    ).getStats({ range: 'all' });
    expect(statsB.inventorySummary.replenishmentRequiredCount).toBe(1);
    expect(statsB.inventoryOverview[0]).toMatchObject({
      incomingOrderQty: 50,
      effectiveAvailableStock: 80,
      originalRecommendedOrderQty: 90,
      remainingReplenishment: 40,
      status: 'REPLENISHMENT_REQUIRED',
    });

    // Scenario C: Fully covered — Incoming 100 (APPROVED 100 + ignored DRAFT 50)
    const statsC = await createStatsService(
      makePrisma([
        poRef(PurchaseOrderStatus.APPROVED, 100, 0),
        poRef(PurchaseOrderStatus.DRAFT, 50, 0),
      ]),
    ).getStats({ range: 'all' });
    expect(statsC.inventorySummary.replenishmentRequiredCount).toBe(0);
    expect(statsC.inventorySummary.incomingStockCount).toBe(1);
    expect(statsC.inventorySummary.totalOriginalRecommendedOrderUnits).toBe(90);
    expect(statsC.inventorySummary.totalRemainingReplenishmentUnits).toBe(0);
    expect(statsC.inventoryOverview[0]).toMatchObject({
      incomingOrderQty: 100,
      effectiveAvailableStock: 130,
      originalRecommendedOrderQty: 90,
      remainingReplenishment: 0,
      status: 'INCOMING_STOCK',
    });
  });

  it('validates query range and date filters strictly', async () => {
    const badRange = plainToInstance(GetStatsQueryDto, { range: 'year' });
    expect((await validate(badRange)).length).toBeGreaterThan(0);

    const prisma: any = {};
    const service = createStatsService(prisma);

    await expect(service.getStats({ from: '2026-02-30' })).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      service.getStats({ from: '2026-12-10', to: '2026-12-01' }),
    ).rejects.toThrow(BadRequestException);
  });
});
