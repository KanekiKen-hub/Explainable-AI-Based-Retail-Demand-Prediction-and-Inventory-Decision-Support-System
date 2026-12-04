import { BadRequestException } from '@nestjs/common';
import { PurchaseOrderStatus } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AnalyticsService } from './analytics.service.js';
import { AnalyticsQueryDto } from './dto/analytics-query.dto.js';

describe('AnalyticsService', () => {
  function createMocks() {
    const prisma: any = {
      predictionHistory: { findMany: vi.fn().mockResolvedValue([]) },
      purchaseOrder: { findMany: vi.fn().mockResolvedValue([]) },
    };
    const inventoryService: any = {
      getIntelligence: vi.fn().mockResolvedValue({
        summary: {
          totalPositions: 0,
          configuredInventoryCount: 0,
          totalUnitsInStock: 0,
          replenishmentRequiredCount: 0,
          outOfStockCount: 0,
          lowStockCount: 0,
          incomingStockCount: 0,
          adequateStockCount: 0,
          noForecastCount: 0,
          insufficientDataCount: 0,
          totalOutstandingIncomingUnits: 0,
          totalRemainingReplenishmentUnits: 0,
        },
        totalCount: 0,
        filteredCount: 0,
        items: [],
      }),
    };
    return { prisma, inventoryService };
  }

  it('handles empty database safely across demand, inventory, and procurement analytics', async () => {
    const { prisma, inventoryService } = createMocks();
    const service = new AnalyticsService(prisma, inventoryService);

    const demand = await service.getDemandAnalytics({ range: '30d' });
    expect(demand.summary.totalPredictions).toBe(0);
    expect(demand.summary.uniqueProducts).toBe(0);
    expect(demand.summary.avgPredictedDemand).toBeNull();
    expect(demand.trend).toEqual([]);
    expect(demand.historicalComparisons).toEqual([]);

    const inv = await service.getInventoryAnalytics({});
    expect(inv.valuationAvailable).toBe(false);
    expect(inv.byCategory).toEqual([]);
    expect(inv.byStore).toEqual([]);

    const proc = await service.getProcurementAnalytics({ range: '30d' });
    expect(proc.summary.totalOrders).toBe(0);
    expect(proc.summary.netQuantityVariance).toBeNull();
    expect(proc.summary.totalOutstandingIncomingUnits).toBe(0);
  });

  it('aggregates demand trends, distinct products vs predictions, and historical pair comparisons', async () => {
    const { prisma, inventoryService } = createMocks();
    prisma.predictionHistory.findMany.mockResolvedValueOnce([
      {
        id: 'p1',
        productId: 'P0001',
        storeId: 'S001',
        forecastDate: new Date('2023-08-30T00:00:00Z'),
        predictedDemand: '80.0000',
        currentInventory: 45,
        recommendedOrderQty: 55,
        explanationSnapshot: { baseValue: 70, features: [] },
        createdAt: new Date('2026-12-01T10:00:00Z'),
        product: { id: 'P0001', name: 'Smartphone Ultra 5G', sku: 'P0001', category: 'Electronics' },
        store: { id: 'S001', name: 'Downtown Flagship', region: 'North' },
      },
      {
        id: 'p2',
        productId: 'P0001',
        storeId: 'S001',
        forecastDate: new Date('2023-08-31T00:00:00Z'),
        predictedDemand: '110.0000',
        currentInventory: 45,
        recommendedOrderQty: 85,
        explanationSnapshot: null,
        createdAt: new Date('2026-12-01T12:00:00Z'),
        product: { id: 'P0001', name: 'Smartphone Ultra 5G', sku: 'P0001', category: 'Electronics' },
        store: { id: 'S001', name: 'Downtown Flagship', region: 'North' },
      },
      {
        id: 'p3',
        productId: 'P0004',
        storeId: 'S002',
        forecastDate: new Date('2023-08-31T00:00:00Z'),
        predictedDemand: '30.0000',
        currentInventory: 100,
        recommendedOrderQty: 0,
        explanationSnapshot: null,
        createdAt: new Date('2026-12-01T14:00:00Z'),
        product: { id: 'P0004', name: 'Crew T-Shirt', sku: 'P0004', category: 'Clothing' },
        store: { id: 'S002', name: 'Suburban Mall', region: 'South' },
      },
    ]);

    const res = await new AnalyticsService(prisma, inventoryService).getDemandAnalytics({
      range: 'all',
      granularity: 'month',
    });

    expect(res.summary.totalPredictions).toBe(3);
    expect(res.summary.uniqueProducts).toBe(2);
    expect(res.summary.uniquePairs).toBe(2);
    expect(res.summary.avgPredictedDemand).toBe(73.33);
    expect(res.trend).toEqual([
      {
        bucket: '2026-12',
        forecastCount: 3,
        avgPredictedDemand: 73.33,
        totalPredictedDemand: 220,
      },
    ]);
    expect(res.highestDemandProducts[0].productId).toBe('P0001');
    expect(res.lowestDemandProducts[0].productId).toBe('P0004');
    expect(res.historicalComparisons).toHaveLength(1);
    expect(res.historicalComparisons[0].demandDeltaFromPrevious).toBe(30);
  });

  it('computes PO quantity variance and excludes draft and cancelled orders from incoming units', async () => {
    const { prisma, inventoryService } = createMocks();
    prisma.purchaseOrder.findMany.mockResolvedValueOnce([
      {
        id: 'po-1',
        poNumber: 'PO-1',
        status: PurchaseOrderStatus.PARTIALLY_RECEIVED,
        orderDate: new Date('2026-12-01T00:00:00Z'),
        storeId: 'S001',
        supplierId: 'SUP-1',
        store: { id: 'S001', name: 'Downtown Flagship', region: 'North' },
        supplier: { id: 'SUP-1', name: 'Acme Supply' },
        items: [
          {
            productId: 'P0001',
            recommendedQuantity: 80,
            orderedQuantity: 100,
            receivedQuantity: 40,
            product: { id: 'P0001', name: 'Smartphone', sku: 'P0001', category: 'Electronics' },
          },
        ],
      },
      {
        id: 'po-2',
        poNumber: 'PO-2',
        status: PurchaseOrderStatus.CANCELLED,
        orderDate: new Date('2026-12-01T00:00:00Z'),
        storeId: 'S001',
        supplierId: 'SUP-1',
        store: { id: 'S001', name: 'Downtown Flagship', region: 'North' },
        supplier: { id: 'SUP-1', name: 'Acme Supply' },
        items: [
          {
            productId: 'P0002',
            recommendedQuantity: 50,
            orderedQuantity: 40,
            receivedQuantity: 0,
            product: { id: 'P0002', name: 'Earbuds', sku: 'P0002', category: 'Electronics' },
          },
        ],
      },
      {
        id: 'po-3',
        poNumber: 'PO-3',
        status: PurchaseOrderStatus.DRAFT,
        orderDate: new Date('2026-12-01T00:00:00Z'),
        storeId: 'S002',
        supplierId: 'SUP-1',
        store: { id: 'S002', name: 'Suburban Mall', region: 'South' },
        supplier: { id: 'SUP-1', name: 'Acme Supply' },
        items: [
          {
            productId: 'P0003',
            recommendedQuantity: 30,
            orderedQuantity: 30,
            receivedQuantity: 0,
            product: { id: 'P0003', name: 'TV 55', sku: 'P0003', category: 'Electronics' },
          },
        ],
      },
    ]);

    const res = await new AnalyticsService(prisma, inventoryService).getProcurementAnalytics({
      range: 'all',
    });

    expect(res.summary.totalOrders).toBe(3);
    expect(res.summary.activePipelineOrders).toBe(2);
    expect(res.summary.cancelledOrders).toBe(1);
    // Only PO-1 (PARTIALLY_RECEIVED: 100 - 40 = 60) counts toward incoming units
    expect(res.summary.totalOutstandingIncomingUnits).toBe(60);
    expect(res.summary.totalRecommendedQuantity).toBe(160);
    expect(res.summary.totalOrderedQuantity).toBe(170);
    expect(res.summary.netQuantityVariance).toBe(10);
    expect(res.summary.positiveVarianceUnits).toBe(20);
    expect(res.summary.negativeVarianceUnits).toBe(10);
    expect(res.summary.ordersWithManualAdjustment).toBe(2);
    expect(res.summary.ordersMatchingRecommendation).toBe(1);
  });

  it('loads verified Phase 1 Global SHAP importance and reports unfabricated forecast performance state', () => {
    const { prisma, inventoryService } = createMocks();
    const service = new AnalyticsService(prisma, inventoryService);

    const globalShap = service.getGlobalExplainability();
    expect(globalShap.available).toBe(true);
    expect(globalShap.verified).toBe(true);
    expect(globalShap.features).toHaveLength(54);
    expect(globalShap.features[0].feature).toBe('Category_Groceries');
    expect(globalShap.methodology?.selectedRowCount).toBe(300);

    const perf = service.getForecastPerformance();
    expect(perf.actualObservationsAvailable).toBe(false);
    expect(perf.liveOperationalMetrics).toBeNull();
    expect(perf.phase1Benchmark.available).toBe(true);
    expect(perf.phase1Benchmark.models.some((m) => m.model === 'Random Forest' && m.isActiveModel)).toBe(true);

    // Missing artifact safe fallback without throwing or exposing filesystem paths
    const brokenService = new AnalyticsService(prisma, inventoryService);
    vi.spyOn(brokenService as any, 'resolveMlArtifactPath').mockReturnValue(null);
    const unavailableShap = brokenService.getGlobalExplainability();
    expect(unavailableShap.available).toBe(false);
    expect(unavailableShap.verified).toBe(false);
    expect(unavailableShap.features).toEqual([]);
  });

  it('rejects invalid query parameters and inverted calendar date filters', async () => {
    const badRange = plainToInstance(AnalyticsQueryDto, { range: 'year' });
    expect((await validate(badRange)).length).toBeGreaterThan(0);

    const badGranularity = plainToInstance(AnalyticsQueryDto, { granularity: 'hour' });
    expect((await validate(badGranularity)).length).toBeGreaterThan(0);

    const { prisma, inventoryService } = createMocks();
    const service = new AnalyticsService(prisma, inventoryService);
    await expect(service.getDemandAnalytics({ from: '2026-02-30' })).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      service.getDemandAnalytics({ from: '2026-12-10', to: '2026-12-01' }),
    ).rejects.toThrow(BadRequestException);
  });
});
