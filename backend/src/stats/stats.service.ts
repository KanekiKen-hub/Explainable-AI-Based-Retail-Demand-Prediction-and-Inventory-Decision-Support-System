import { BadRequestException, Injectable } from '@nestjs/common';
import { PurchaseOrderStatus } from '@prisma/client';
import { InventoryIntelligenceStatus } from '../inventory/dto/get-inventory-intelligence-query.dto.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { GetStatsQueryDto, StatsRange } from './dto/get-stats-query.dto.js';

export type DashboardInventoryStatus = InventoryIntelligenceStatus;

export interface DashboardInventoryItem {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  category: string;
  productActive: boolean;
  storeId: string;
  storeName: string;
  storeRegion: string;
  storeActive: boolean;
  currentStock: number;
  reorderLevel: number | null;
  safetyStock: number | null;
  incomingOrderQty: number;
  effectiveAvailableStock: number | null;
  latestPredictionId: string | null;
  latestForecastDate: string | null;
  predictedDemand: number | null;
  originalRecommendedOrderQty: number | null;
  remainingReplenishment: number | null;
  recommendedOrder: number | null;
  status: DashboardInventoryStatus;
  lastUpdatedAt: string;
}

export interface DashboardStats {
  period: {
    range: StatsRange | 'custom';
    from: string | null;
    to: string | null;
    label: string;
  };
  operational: {
    totalProducts: number;
    activeProducts: number;
    totalStores: number;
    activeStores: number;
    totalSuppliers: number;
    activeSuppliers: number;
    totalInventoryRecords: number;
    totalUnitsInStock: number;
    openPurchaseOrders: number;
    incomingPurchaseOrders: number;
    totalOutstandingOrderUnits: number;
  };
  forecasts: {
    totalPredictions: number;
    allTimePredictions: number;
    uniqueForecastedPairs: number;
    latestPredictionAt: string | null;
    avgPredictedDemand: number | null;
    activityOverTime: Array<{
      date: string;
      forecastCount: number;
      avgPredictedDemand: number;
    }>;
    demandByCategory: Array<{
      category: string;
      forecastCount: number;
      avgPredictedDemand: number;
      totalPredictedDemand: number;
    }>;
  };
  inventorySummary: {
    zeroStockCount: number;
    lowStockCount: number;
    replenishmentRequiredCount: number;
    incomingStockCount: number;
    adequateStockCount: number;
    unforecastedCount: number;
    insufficientDataCount: number;
    totalOriginalRecommendedOrderUnits: number;
    totalRemainingReplenishmentUnits: number;
    totalRecommendedOrderUnits: number;
    distribution: Array<{
      status: DashboardInventoryStatus;
      label: string;
      count: number;
      units: number;
    }>;
  };
  purchaseOrderBreakdown: Array<{
    status: PurchaseOrderStatus;
    label: string;
    count: number;
    outstandingUnits: number;
  }>;
  inventoryOverview: DashboardInventoryItem[];
}

const OPEN_PO_STATUSES = new Set<PurchaseOrderStatus>([
  PurchaseOrderStatus.DRAFT,
  PurchaseOrderStatus.APPROVED,
  PurchaseOrderStatus.ORDERED,
  PurchaseOrderStatus.PARTIALLY_RECEIVED,
]);

const INCOMING_PO_STATUSES: PurchaseOrderStatus[] = [
  PurchaseOrderStatus.APPROVED,
  PurchaseOrderStatus.ORDERED,
  PurchaseOrderStatus.PARTIALLY_RECEIVED,
];

const PO_STATUS_LABELS: Record<PurchaseOrderStatus, string> = {
  [PurchaseOrderStatus.DRAFT]: 'Draft',
  [PurchaseOrderStatus.APPROVED]: 'Approved',
  [PurchaseOrderStatus.ORDERED]: 'Ordered',
  [PurchaseOrderStatus.PARTIALLY_RECEIVED]: 'Partially Received',
  [PurchaseOrderStatus.RECEIVED]: 'Received',
  [PurchaseOrderStatus.CANCELLED]: 'Cancelled',
};

const INVENTORY_STATUS_META: Array<{
  status: DashboardInventoryStatus;
  label: string;
}> = [
  { status: 'OUT_OF_STOCK', label: 'Zero Stock' },
  { status: 'REPLENISHMENT_REQUIRED', label: 'Replenishment Required' },
  { status: 'INCOMING_STOCK', label: 'Incoming Stock' },
  { status: 'LOW_STOCK', label: 'Low Stock' },
  { status: 'ADEQUATE_STOCK', label: 'Adequate Stock' },
  { status: 'NO_FORECAST', label: 'Awaiting Forecast' },
  { status: 'INSUFFICIENT_DATA', label: 'Insufficient Data' },
];

@Injectable()
export class StatsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventoryService: InventoryService,
  ) {}

  private parseDateBound(
    value: string | undefined,
    endOfDay: boolean,
  ): Date | undefined {
    if (!value) return undefined;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new BadRequestException(
        `Invalid date "${value}". Expected YYYY-MM-DD.`,
      );
    }
    const suffix = endOfDay ? 'T23:59:59.999Z' : 'T00:00:00.000Z';
    const parsed = new Date(`${value}${suffix}`);
    if (
      Number.isNaN(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== value
    ) {
      throw new BadRequestException(`Invalid calendar date "${value}".`);
    }
    return parsed;
  }

  private resolvePeriod(query: GetStatsQueryDto) {
    const now = new Date();
    const explicitFrom = this.parseDateBound(query.from, false);
    const explicitTo = this.parseDateBound(query.to, true);
    if (explicitFrom && explicitTo && explicitFrom > explicitTo) {
      throw new BadRequestException('from date cannot be after to date.');
    }

    if (explicitFrom || explicitTo) {
      return {
        range: 'custom' as const,
        fromDate: explicitFrom,
        toDate: explicitTo,
        label: `Custom window (${query.from ?? 'start'} to ${query.to ?? 'now'})`,
      };
    }

    const range: StatsRange = query.range ?? '30d';
    if (range === 'all') {
      return {
        range,
        fromDate: undefined,
        toDate: undefined,
        label: 'All recorded forecasts',
      };
    }

    const days = range === '7d' ? 7 : range === '90d' ? 90 : 30;
    const fromDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    return {
      range,
      fromDate,
      toDate: now,
      label: `Last ${days} days`,
    };
  }

  async getStats(query: GetStatsQueryDto = {}): Promise<DashboardStats> {
    const period = this.resolvePeriod(query);
    const forecastWhere =
      period.fromDate || period.toDate
        ? {
            createdAt: {
              ...(period.fromDate ? { gte: period.fromDate } : {}),
              ...(period.toDate ? { lte: period.toDate } : {}),
            },
          }
        : undefined;

    const [
      totalProducts,
      activeProducts,
      totalStores,
      activeStores,
      totalSuppliers,
      activeSuppliers,
      poStatusGroups,
      allTimePredictions,
      periodForecasts,
      intelligence,
    ] = await Promise.all([
      this.prisma.product.count(),
      this.prisma.product.count({ where: { active: true } }),
      this.prisma.store.count(),
      this.prisma.store.count({ where: { active: true } }),
      this.prisma.supplier.count(),
      this.prisma.supplier.count({ where: { active: true } }),
      this.prisma.purchaseOrder.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.predictionHistory.count(),
      this.prisma.predictionHistory.findMany({
        where: forecastWhere,
        select: {
          id: true,
          productId: true,
          storeId: true,
          predictedDemand: true,
          createdAt: true,
          product: {
            select: {
              category: true,
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.inventoryService.getIntelligence(),
    ]);

    // Derive outstanding incoming units per PO status from authoritative InventoryIntelligence
    const outstandingByStatus = new Map<PurchaseOrderStatus, number>();
    for (const position of intelligence.items) {
      for (const poRef of position.incomingPurchaseOrders) {
        outstandingByStatus.set(
          poRef.status,
          (outstandingByStatus.get(poRef.status) ?? 0) +
            poRef.outstandingQuantity,
        );
      }
    }
    const totalOutstandingOrderUnits =
      intelligence.summary.totalOutstandingIncomingUnits;

    let openPurchaseOrders = 0;
    let incomingPurchaseOrders = 0;
    const statusCountMap = new Map<PurchaseOrderStatus, number>();
    for (const group of poStatusGroups) {
      const count = group._count._all;
      statusCountMap.set(group.status, count);
      if (OPEN_PO_STATUSES.has(group.status)) {
        openPurchaseOrders += count;
      }
      if (INCOMING_PO_STATUSES.includes(group.status)) {
        incomingPurchaseOrders += count;
      }
    }

    const purchaseOrderBreakdown = (
      [
        PurchaseOrderStatus.DRAFT,
        PurchaseOrderStatus.APPROVED,
        PurchaseOrderStatus.ORDERED,
        PurchaseOrderStatus.PARTIALLY_RECEIVED,
        PurchaseOrderStatus.RECEIVED,
        PurchaseOrderStatus.CANCELLED,
      ] as const
    ).map((status) => ({
      status,
      label: PO_STATUS_LABELS[status],
      count: statusCountMap.get(status) ?? 0,
      outstandingUnits: outstandingByStatus.get(status) ?? 0,
    }));

    // Forecast aggregations over the selected period
    const uniquePairs = new Set<string>();
    const dailyMap = new Map<
      string,
      { forecastCount: number; sumDemand: number }
    >();
    const categoryMap = new Map<
      string,
      { forecastCount: number; sumDemand: number }
    >();

    let periodDemandSum = 0;
    let latestPredictionAt: string | null = null;

    for (const pred of periodForecasts) {
      const demand = Number(pred.predictedDemand);
      periodDemandSum += demand;
      uniquePairs.add(`${pred.productId}::${pred.storeId}`);

      const createdIso = new Date(pred.createdAt).toISOString();
      if (!latestPredictionAt || createdIso > latestPredictionAt) {
        latestPredictionAt = createdIso;
      }

      const dayKey = createdIso.slice(0, 10);
      const dayEntry = dailyMap.get(dayKey) ?? {
        forecastCount: 0,
        sumDemand: 0,
      };
      dayEntry.forecastCount += 1;
      dayEntry.sumDemand += demand;
      dailyMap.set(dayKey, dayEntry);

      const category = pred.product?.category ?? 'Uncategorized';
      const catEntry = categoryMap.get(category) ?? {
        forecastCount: 0,
        sumDemand: 0,
      };
      catEntry.forecastCount += 1;
      catEntry.sumDemand += demand;
      categoryMap.set(category, catEntry);
    }

    const totalPredictions = periodForecasts.length;
    const avgPredictedDemand =
      totalPredictions > 0
        ? Math.round((periodDemandSum / totalPredictions) * 100) / 100
        : null;

    const activityOverTime = Array.from(dailyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, stats]) => ({
        date,
        forecastCount: stats.forecastCount,
        avgPredictedDemand:
          Math.round((stats.sumDemand / stats.forecastCount) * 100) / 100,
      }));

    const demandByCategory = Array.from(categoryMap.entries())
      .map(([category, stats]) => ({
        category,
        forecastCount: stats.forecastCount,
        avgPredictedDemand:
          Math.round((stats.sumDemand / stats.forecastCount) * 100) / 100,
        totalPredictedDemand: Math.round(stats.sumDemand * 100) / 100,
      }))
      .sort((a, b) => b.totalPredictedDemand - a.totalPredictedDemand);

    // Configured inventory positions unified with InventoryService.getIntelligence
    const configuredPositions = intelligence.items.filter(
      (position) => !position.missingInventory,
    );

    let zeroStockCount = 0;
    let lowStockCount = 0;
    let replenishmentRequiredCount = 0;
    let incomingStockCount = 0;
    let adequateStockCount = 0;
    let unforecastedCount = 0;
    let insufficientDataCount = 0;
    let totalOriginalRecommendedOrderUnits = 0;
    let totalRemainingReplenishmentUnits = 0;

    const statusDistributionMap = new Map<
      DashboardInventoryStatus,
      { count: number; units: number }
    >();

    const inventoryOverview: DashboardInventoryItem[] = configuredPositions.map(
      (position) => {
        const stock = position.currentStock ?? 0;

        if (position.status === 'OUT_OF_STOCK') {
          zeroStockCount += 1;
        } else if (position.status === 'LOW_STOCK') {
          lowStockCount += 1;
        } else if (position.status === 'INCOMING_STOCK') {
          incomingStockCount += 1;
        } else if (position.status === 'ADEQUATE_STOCK') {
          adequateStockCount += 1;
        } else if (position.status === 'NO_FORECAST') {
          unforecastedCount += 1;
        } else if (position.status === 'INSUFFICIENT_DATA') {
          insufficientDataCount += 1;
        }

        if (position.originalRecommendedOrderQty !== null) {
          totalOriginalRecommendedOrderUnits +=
            position.originalRecommendedOrderQty;
        }

        if (
          position.remainingReplenishment !== null &&
          position.remainingReplenishment > 0
        ) {
          replenishmentRequiredCount += 1;
          totalRemainingReplenishmentUnits += position.remainingReplenishment;
        }

        const dist = statusDistributionMap.get(position.status) ?? {
          count: 0,
          units: 0,
        };
        dist.count += 1;
        dist.units += stock;
        statusDistributionMap.set(position.status, dist);

        return {
          id: position.inventoryId ?? `${position.productId}::${position.storeId}`,
          productId: position.productId,
          productName: position.product?.name ?? position.productId,
          sku: position.product?.sku ?? position.productId,
          category: position.product?.category ?? 'Uncategorized',
          productActive: position.product?.active ?? true,
          storeId: position.storeId,
          storeName: position.store?.name ?? position.storeId,
          storeRegion: position.store?.region ?? 'Unknown',
          storeActive: position.store?.active ?? true,
          currentStock: stock,
          reorderLevel: position.reorderLevel,
          safetyStock: position.effectiveSafetyStock,
          incomingOrderQty: position.incomingOrderQty,
          effectiveAvailableStock: position.effectiveAvailableStock,
          latestPredictionId: position.latestPredictionId,
          latestForecastDate: position.forecastDate,
          predictedDemand: position.predictedDemand,
          originalRecommendedOrderQty: position.originalRecommendedOrderQty,
          remainingReplenishment: position.remainingReplenishment,
          recommendedOrder: position.remainingReplenishment,
          status: position.status,
          lastUpdatedAt: position.lastUpdatedAt
            ? new Date(position.lastUpdatedAt).toISOString()
            : new Date(0).toISOString(),
        };
      },
    );

    const distribution = INVENTORY_STATUS_META.map(({ status, label }) => {
      const entry = statusDistributionMap.get(status) ?? { count: 0, units: 0 };
      return {
        status,
        label,
        count: entry.count,
        units: entry.units,
      };
    });

    return {
      period: {
        range: period.range,
        from: period.fromDate ? period.fromDate.toISOString() : null,
        to: period.toDate ? period.toDate.toISOString() : null,
        label: period.label,
      },
      operational: {
        totalProducts,
        activeProducts,
        totalStores,
        activeStores,
        totalSuppliers,
        activeSuppliers,
        totalInventoryRecords: intelligence.summary.configuredInventoryCount,
        totalUnitsInStock: intelligence.summary.totalUnitsInStock,
        openPurchaseOrders,
        incomingPurchaseOrders,
        totalOutstandingOrderUnits,
      },
      forecasts: {
        totalPredictions,
        allTimePredictions,
        uniqueForecastedPairs: uniquePairs.size,
        latestPredictionAt,
        avgPredictedDemand,
        activityOverTime,
        demandByCategory,
      },
      inventorySummary: {
        zeroStockCount,
        lowStockCount,
        replenishmentRequiredCount,
        incomingStockCount,
        adequateStockCount,
        unforecastedCount,
        insufficientDataCount,
        totalOriginalRecommendedOrderUnits,
        totalRemainingReplenishmentUnits,
        totalRecommendedOrderUnits: totalRemainingReplenishmentUnits,
        distribution,
      },
      purchaseOrderBreakdown,
      inventoryOverview,
    };
  }
}
