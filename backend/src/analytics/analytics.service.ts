import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BadRequestException, Injectable } from '@nestjs/common';
import { PurchaseOrderStatus } from '@prisma/client';
import { InventoryService } from '../inventory/inventory.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  AnalyticsGranularity,
  AnalyticsQueryDto,
  AnalyticsRange,
} from './dto/analytics-query.dto.js';

const INCOMING_PO_STATUSES = new Set<PurchaseOrderStatus>([
  PurchaseOrderStatus.APPROVED,
  PurchaseOrderStatus.ORDERED,
  PurchaseOrderStatus.PARTIALLY_RECEIVED,
]);

const ACTIVE_PIPELINE_STATUSES = new Set<PurchaseOrderStatus>([
  PurchaseOrderStatus.DRAFT,
  PurchaseOrderStatus.APPROVED,
  PurchaseOrderStatus.ORDERED,
  PurchaseOrderStatus.PARTIALLY_RECEIVED,
]);

const PO_STATUS_LABELS: Record<PurchaseOrderStatus, string> = {
  [PurchaseOrderStatus.DRAFT]: 'Draft',
  [PurchaseOrderStatus.APPROVED]: 'Approved',
  [PurchaseOrderStatus.ORDERED]: 'Ordered',
  [PurchaseOrderStatus.PARTIALLY_RECEIVED]: 'Partially Received',
  [PurchaseOrderStatus.RECEIVED]: 'Received',
  [PurchaseOrderStatus.CANCELLED]: 'Cancelled',
};

@Injectable()
export class AnalyticsService {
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

  private resolvePeriod(query: AnalyticsQueryDto) {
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
        label: `Custom (${query.from ?? 'start'} to ${query.to ?? 'now'})`,
      };
    }

    const range: AnalyticsRange = query.range ?? '30d';
    if (range === 'all') {
      return {
        range,
        fromDate: undefined,
        toDate: undefined,
        label: 'All persisted records',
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

  private formatTrendBucket(
    date: Date,
    granularity: AnalyticsGranularity,
  ): string {
    const iso = date.toISOString();
    if (granularity === 'month') {
      return iso.slice(0, 7);
    }
    if (granularity === 'week') {
      const utc = new Date(
        Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
      );
      const dayNum = utc.getUTCDay() || 7;
      utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
      const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
      const weekNo = Math.ceil(
        ((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7,
      );
      return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
    }
    return iso.slice(0, 10);
  }

  private round2(value: number): number {
    return Math.round(value * 100) / 100;
  }

  private resolveMlArtifactPath(...segments: string[]): string | null {
    const candidates = [
      resolve(process.cwd(), 'ml', ...segments),
      resolve(process.cwd(), '..', 'ml', ...segments),
    ];
    for (const candidate of candidates) {
      if (existsSync(candidate)) {
        return candidate;
      }
    }
    return null;
  }

  async getDemandAnalytics(query: AnalyticsQueryDto = {}) {
    const period = this.resolvePeriod(query);
    const granularity: AnalyticsGranularity = query.granularity ?? 'day';

    const where: any = {
      ...(query.storeId ? { storeId: query.storeId } : {}),
      ...(query.category ? { product: { category: query.category } } : {}),
      ...((period.fromDate || period.toDate)
        ? {
            createdAt: {
              ...(period.fromDate ? { gte: period.fromDate } : {}),
              ...(period.toDate ? { lte: period.toDate } : {}),
            },
          }
        : {}),
    };

    const predictions = await this.prisma.predictionHistory.findMany({
      where,
      select: {
        id: true,
        productId: true,
        storeId: true,
        forecastDate: true,
        predictedDemand: true,
        currentInventory: true,
        recommendedOrderQty: true,
        explanationSnapshot: true,
        createdAt: true,
        product: {
          select: { id: true, name: true, sku: true, category: true },
        },
        store: {
          select: { id: true, name: true, region: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const uniqueProducts = new Set<string>();
    const uniqueStores = new Set<string>();
    const uniquePairs = new Set<string>();

    const trendMap = new Map<
      string,
      { forecastCount: number; sumDemand: number }
    >();
    const categoryMap = new Map<
      string,
      { forecastCount: number; sumDemand: number; products: Set<string> }
    >();
    const productMap = new Map<
      string,
      {
        productId: string;
        productName: string;
        sku: string;
        category: string;
        forecastCount: number;
        sumDemand: number;
        latestPredictedDemand: number;
        latestForecastAt: string;
      }
    >();
    const storeMap = new Map<
      string,
      {
        storeId: string;
        storeName: string;
        region: string;
        forecastCount: number;
        sumDemand: number;
        products: Set<string>;
      }
    >();
    const pairMap = new Map<
      string,
      {
        productId: string;
        productName: string;
        category: string;
        storeId: string;
        storeName: string;
        forecastCount: number;
        sumDemand: number;
        minDemand: number;
        maxDemand: number;
        snapshots: Array<{
          predictionId: string;
          createdAt: string;
          forecastDate: string;
          predictedDemand: number;
          currentInventory: number;
          recommendedOrderQty: number;
          hasExplanation: boolean;
        }>;
      }
    >();

    let totalDemandSum = 0;
    let minDemand: number | null = null;
    let maxDemand: number | null = null;

    for (const pred of predictions) {
      const demand = Number(pred.predictedDemand);
      const createdAtIso = new Date(pred.createdAt).toISOString();
      const forecastDateStr = new Date(pred.forecastDate)
        .toISOString()
        .slice(0, 10);

      totalDemandSum += demand;
      if (minDemand === null || demand < minDemand) minDemand = demand;
      if (maxDemand === null || demand > maxDemand) maxDemand = demand;

      uniqueProducts.add(pred.productId);
      uniqueStores.add(pred.storeId);
      const pairKey = `${pred.productId}::${pred.storeId}`;
      uniquePairs.add(pairKey);

      const bucket = this.formatTrendBucket(new Date(pred.createdAt), granularity);
      const tEntry = trendMap.get(bucket) ?? { forecastCount: 0, sumDemand: 0 };
      tEntry.forecastCount += 1;
      tEntry.sumDemand += demand;
      trendMap.set(bucket, tEntry);

      const category = pred.product?.category ?? 'Uncategorized';
      const cEntry = categoryMap.get(category) ?? {
        forecastCount: 0,
        sumDemand: 0,
        products: new Set<string>(),
      };
      cEntry.forecastCount += 1;
      cEntry.sumDemand += demand;
      cEntry.products.add(pred.productId);
      categoryMap.set(category, cEntry);

      const existingProd = productMap.get(pred.productId);
      if (existingProd) {
        existingProd.forecastCount += 1;
        existingProd.sumDemand += demand;
        existingProd.latestPredictedDemand = demand;
        existingProd.latestForecastAt = createdAtIso;
      } else {
        productMap.set(pred.productId, {
          productId: pred.productId,
          productName: pred.product?.name ?? pred.productId,
          sku: pred.product?.sku ?? pred.productId,
          category,
          forecastCount: 1,
          sumDemand: demand,
          latestPredictedDemand: demand,
          latestForecastAt: createdAtIso,
        });
      }

      const existingStore = storeMap.get(pred.storeId);
      if (existingStore) {
        existingStore.forecastCount += 1;
        existingStore.sumDemand += demand;
        existingStore.products.add(pred.productId);
      } else {
        storeMap.set(pred.storeId, {
          storeId: pred.storeId,
          storeName: pred.store?.name ?? pred.storeId,
          region: pred.store?.region ?? 'Unknown',
          forecastCount: 1,
          sumDemand: demand,
          products: new Set([pred.productId]),
        });
      }

      const existingPair = pairMap.get(pairKey);
      const snapshotItem = {
        predictionId: pred.id,
        createdAt: createdAtIso,
        forecastDate: forecastDateStr,
        predictedDemand: demand,
        currentInventory: pred.currentInventory,
        recommendedOrderQty: pred.recommendedOrderQty,
        hasExplanation:
          pred.explanationSnapshot !== null &&
          pred.explanationSnapshot !== undefined,
      };
      if (existingPair) {
        existingPair.forecastCount += 1;
        existingPair.sumDemand += demand;
        existingPair.minDemand = Math.min(existingPair.minDemand, demand);
        existingPair.maxDemand = Math.max(existingPair.maxDemand, demand);
        existingPair.snapshots.push(snapshotItem);
      } else {
        pairMap.set(pairKey, {
          productId: pred.productId,
          productName: pred.product?.name ?? pred.productId,
          category,
          storeId: pred.storeId,
          storeName: pred.store?.name ?? pred.storeId,
          forecastCount: 1,
          sumDemand: demand,
          minDemand: demand,
          maxDemand: demand,
          snapshots: [snapshotItem],
        });
      }
    }

    const totalPredictions = predictions.length;
    const byProduct = Array.from(productMap.values())
      .map((p) => ({
        productId: p.productId,
        productName: p.productName,
        sku: p.sku,
        category: p.category,
        forecastCount: p.forecastCount,
        avgPredictedDemand: this.round2(p.sumDemand / p.forecastCount),
        latestPredictedDemand: p.latestPredictedDemand,
        latestForecastAt: p.latestForecastAt,
      }))
      .sort((a, b) => b.avgPredictedDemand - a.avgPredictedDemand);

    const lowestDemandProducts = [...byProduct]
      .sort((a, b) => a.avgPredictedDemand - b.avgPredictedDemand)
      .slice(0, 5);

    const productStoreMatrix = Array.from(pairMap.values()).map((pair) => {
      const latest = pair.snapshots[pair.snapshots.length - 1];
      return {
        productId: pair.productId,
        productName: pair.productName,
        category: pair.category,
        storeId: pair.storeId,
        storeName: pair.storeName,
        forecastCount: pair.forecastCount,
        avgPredictedDemand: this.round2(pair.sumDemand / pair.forecastCount),
        minPredictedDemand: pair.minDemand,
        maxPredictedDemand: pair.maxDemand,
        latestPredictedDemand: latest.predictedDemand,
        latestRecommendedOrderQty: latest.recommendedOrderQty,
      };
    });

    const historicalComparisons = Array.from(pairMap.values())
      .filter((pair) => pair.snapshots.length >= 2)
      .map((pair) => {
        const previous = pair.snapshots[pair.snapshots.length - 2];
        const latest = pair.snapshots[pair.snapshots.length - 1];
        return {
          productId: pair.productId,
          productName: pair.productName,
          storeId: pair.storeId,
          storeName: pair.storeName,
          snapshotCount: pair.snapshots.length,
          demandDeltaFromPrevious: this.round2(
            latest.predictedDemand - previous.predictedDemand,
          ),
          snapshots: [...pair.snapshots].reverse(),
        };
      });

    return {
      period: {
        range: period.range,
        from: period.fromDate ? period.fromDate.toISOString() : null,
        to: period.toDate ? period.toDate.toISOString() : null,
        label: period.label,
        granularity,
      },
      summary: {
        totalPredictions,
        uniqueProducts: uniqueProducts.size,
        uniqueStores: uniqueStores.size,
        uniquePairs: uniquePairs.size,
        avgPredictedDemand:
          totalPredictions > 0
            ? this.round2(totalDemandSum / totalPredictions)
            : null,
        minPredictedDemand: minDemand,
        maxPredictedDemand: maxDemand,
        totalPredictedDemand: this.round2(totalDemandSum),
      },
      trend: Array.from(trendMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([bucket, stats]) => ({
          bucket,
          forecastCount: stats.forecastCount,
          avgPredictedDemand: this.round2(stats.sumDemand / stats.forecastCount),
          totalPredictedDemand: this.round2(stats.sumDemand),
        })),
      byCategory: Array.from(categoryMap.entries())
        .map(([category, stats]) => ({
          category,
          forecastCount: stats.forecastCount,
          uniqueProducts: stats.products.size,
          avgPredictedDemand: this.round2(stats.sumDemand / stats.forecastCount),
          totalPredictedDemand: this.round2(stats.sumDemand),
        }))
        .sort((a, b) => b.totalPredictedDemand - a.totalPredictedDemand),
      byProduct,
      highestDemandProducts: byProduct.slice(0, 5),
      lowestDemandProducts,
      byStore: Array.from(storeMap.values())
        .map((s) => ({
          storeId: s.storeId,
          storeName: s.storeName,
          region: s.region,
          forecastCount: s.forecastCount,
          uniqueProducts: s.products.size,
          avgPredictedDemand: this.round2(s.sumDemand / s.forecastCount),
          totalPredictedDemand: this.round2(s.sumDemand),
        }))
        .sort((a, b) => b.totalPredictedDemand - a.totalPredictedDemand),
      productStoreMatrix,
      historicalComparisons,
    };
  }

  async getInventoryAnalytics(query: AnalyticsQueryDto = {}) {
    const intelligence = await this.inventoryService.getIntelligence({
      storeId: query.storeId,
      category: query.category,
    });

    const categoryMap = new Map<
      string,
      {
        category: string;
        positionCount: number;
        totalStockUnits: number;
        outOfStockCount: number;
        lowStockCount: number;
        replenishmentRequiredCount: number;
        incomingUnits: number;
        remainingReplenishmentUnits: number;
      }
    >();
    const storeMap = new Map<
      string,
      {
        storeId: string;
        storeName: string;
        region: string;
        positionCount: number;
        totalStockUnits: number;
        outOfStockCount: number;
        lowStockCount: number;
        replenishmentRequiredCount: number;
        incomingUnits: number;
        remainingReplenishmentUnits: number;
      }
    >();
    const statusMap = new Map<
      string,
      { count: number; totalStockUnits: number }
    >();

    for (const item of intelligence.items) {
      const cat = item.product?.category ?? 'Uncategorized';
      const catEntry = categoryMap.get(cat) ?? {
        category: cat,
        positionCount: 0,
        totalStockUnits: 0,
        outOfStockCount: 0,
        lowStockCount: 0,
        replenishmentRequiredCount: 0,
        incomingUnits: 0,
        remainingReplenishmentUnits: 0,
      };
      catEntry.positionCount += 1;
      catEntry.totalStockUnits += item.currentStock ?? 0;
      if (item.status === 'OUT_OF_STOCK') catEntry.outOfStockCount += 1;
      if (item.status === 'LOW_STOCK') catEntry.lowStockCount += 1;
      if ((item.remainingReplenishment ?? 0) > 0) {
        catEntry.replenishmentRequiredCount += 1;
      }
      catEntry.incomingUnits += item.incomingOrderQty;
      catEntry.remainingReplenishmentUnits += item.remainingReplenishment ?? 0;
      categoryMap.set(cat, catEntry);

      const storeEntry = storeMap.get(item.storeId) ?? {
        storeId: item.storeId,
        storeName: item.store?.name ?? item.storeId,
        region: item.store?.region ?? 'Unknown',
        positionCount: 0,
        totalStockUnits: 0,
        outOfStockCount: 0,
        lowStockCount: 0,
        replenishmentRequiredCount: 0,
        incomingUnits: 0,
        remainingReplenishmentUnits: 0,
      };
      storeEntry.positionCount += 1;
      storeEntry.totalStockUnits += item.currentStock ?? 0;
      if (item.status === 'OUT_OF_STOCK') storeEntry.outOfStockCount += 1;
      if (item.status === 'LOW_STOCK') storeEntry.lowStockCount += 1;
      if ((item.remainingReplenishment ?? 0) > 0) {
        storeEntry.replenishmentRequiredCount += 1;
      }
      storeEntry.incomingUnits += item.incomingOrderQty;
      storeEntry.remainingReplenishmentUnits += item.remainingReplenishment ?? 0;
      storeMap.set(item.storeId, storeEntry);

      const stEntry = statusMap.get(item.status) ?? {
        count: 0,
        totalStockUnits: 0,
      };
      stEntry.count += 1;
      stEntry.totalStockUnits += item.currentStock ?? 0;
      statusMap.set(item.status, stEntry);
    }

    return {
      summary: intelligence.summary,
      valuationAvailable: false,
      valuationNote:
        'Acquisition cost is not captured on catalog records (only retail selling price exists); cost-based inventory valuation is omitted rather than fabricated.',
      byCategory: Array.from(categoryMap.values()).sort(
        (a, b) => b.totalStockUnits - a.totalStockUnits,
      ),
      byStore: Array.from(storeMap.values()).sort(
        (a, b) => b.totalStockUnits - a.totalStockUnits,
      ),
      statusBreakdown: Array.from(statusMap.entries()).map(([status, stats]) => ({
        status,
        count: stats.count,
        totalStockUnits: stats.totalStockUnits,
      })),
    };
  }

  async getProcurementAnalytics(query: AnalyticsQueryDto = {}) {
    const period = this.resolvePeriod(query);

    const where: any = {
      ...(query.storeId ? { storeId: query.storeId } : {}),
      ...(query.category
        ? { items: { some: { product: { category: query.category } } } }
        : {}),
      ...((period.fromDate || period.toDate)
        ? {
            orderDate: {
              ...(period.fromDate ? { gte: period.fromDate } : {}),
              ...(period.toDate ? { lte: period.toDate } : {}),
            },
          }
        : {}),
    };

    const orders = await this.prisma.purchaseOrder.findMany({
      where,
      include: {
        store: { select: { id: true, name: true, region: true } },
        supplier: { select: { id: true, name: true } },
        items: {
          where: query.category
            ? { product: { category: query.category } }
            : undefined,
          include: {
            product: {
              select: { id: true, name: true, sku: true, category: true },
            },
          },
        },
      },
      orderBy: { orderDate: 'desc' },
    });

    let activePipelineOrders = 0;
    let cancelledOrders = 0;
    let receivedOrders = 0;
    let totalOutstandingIncomingUnits = 0;

    let comparedItemCount = 0;
    let totalRecommendedQuantity = 0;
    let totalOrderedQuantity = 0;
    let positiveVarianceUnits = 0;
    let negativeVarianceUnits = 0;
    let ordersWithManualAdjustment = 0;
    let ordersMatchingRecommendation = 0;

    const statusStats = new Map<
      PurchaseOrderStatus,
      {
        orderCount: number;
        orderedUnits: number;
        receivedUnits: number;
        outstandingIncomingUnits: number;
      }
    >();

    const varianceItems: Array<{
      purchaseOrderId: string;
      poNumber: string;
      status: PurchaseOrderStatus;
      orderDate: string;
      productId: string;
      productName: string;
      storeId: string;
      storeName: string;
      supplierName: string;
      recommendedQuantity: number;
      orderedQuantity: number;
      variance: number;
      receivedQuantity: number;
    }> = [];

    for (const po of orders) {
      if (ACTIVE_PIPELINE_STATUSES.has(po.status)) activePipelineOrders += 1;
      if (po.status === PurchaseOrderStatus.CANCELLED) cancelledOrders += 1;
      if (po.status === PurchaseOrderStatus.RECEIVED) receivedOrders += 1;

      const stEntry = statusStats.get(po.status) ?? {
        orderCount: 0,
        orderedUnits: 0,
        receivedUnits: 0,
        outstandingIncomingUnits: 0,
      };
      stEntry.orderCount += 1;

      let poComparedCount = 0;
      let poHasAdjustment = false;

      for (const item of po.items) {
        stEntry.orderedUnits += item.orderedQuantity;
        stEntry.receivedUnits += item.receivedQuantity;

        if (INCOMING_PO_STATUSES.has(po.status)) {
          const outstanding = Math.max(
            0,
            item.orderedQuantity - item.receivedQuantity,
          );
          stEntry.outstandingIncomingUnits += outstanding;
          totalOutstandingIncomingUnits += outstanding;
        }

        if (
          item.recommendedQuantity !== null &&
          item.recommendedQuantity !== undefined
        ) {
          poComparedCount += 1;
          comparedItemCount += 1;
          totalRecommendedQuantity += item.recommendedQuantity;
          totalOrderedQuantity += item.orderedQuantity;

          const variance = item.orderedQuantity - item.recommendedQuantity;
          if (variance > 0) positiveVarianceUnits += variance;
          if (variance < 0) negativeVarianceUnits += Math.abs(variance);
          if (variance !== 0) poHasAdjustment = true;

          varianceItems.push({
            purchaseOrderId: po.id,
            poNumber: po.poNumber,
            status: po.status,
            orderDate: new Date(po.orderDate).toISOString().slice(0, 10),
            productId: item.productId,
            productName: item.product?.name ?? item.productId,
            storeId: po.storeId,
            storeName: po.store?.name ?? po.storeId,
            supplierName: po.supplier?.name ?? po.supplierId,
            recommendedQuantity: item.recommendedQuantity,
            orderedQuantity: item.orderedQuantity,
            variance,
            receivedQuantity: item.receivedQuantity,
          });
        }
      }

      if (poComparedCount > 0) {
        if (poHasAdjustment) {
          ordersWithManualAdjustment += 1;
        } else {
          ordersMatchingRecommendation += 1;
        }
      }

      statusStats.set(po.status, stEntry);
    }

    const statusDistribution = (
      [
        PurchaseOrderStatus.DRAFT,
        PurchaseOrderStatus.APPROVED,
        PurchaseOrderStatus.ORDERED,
        PurchaseOrderStatus.PARTIALLY_RECEIVED,
        PurchaseOrderStatus.RECEIVED,
        PurchaseOrderStatus.CANCELLED,
      ] as const
    ).map((status) => {
      const stats = statusStats.get(status) ?? {
        orderCount: 0,
        orderedUnits: 0,
        receivedUnits: 0,
        outstandingIncomingUnits: 0,
      };
      return {
        status,
        label: PO_STATUS_LABELS[status],
        ...stats,
      };
    });

    return {
      period: {
        range: period.range,
        from: period.fromDate ? period.fromDate.toISOString() : null,
        to: period.toDate ? period.toDate.toISOString() : null,
        label: period.label,
      },
      summary: {
        totalOrders: orders.length,
        activePipelineOrders,
        cancelledOrders,
        receivedOrders,
        totalOutstandingIncomingUnits,
        comparedItemCount,
        totalRecommendedQuantity,
        totalOrderedQuantity,
        netQuantityVariance:
          comparedItemCount > 0
            ? totalOrderedQuantity - totalRecommendedQuantity
            : null,
        positiveVarianceUnits,
        negativeVarianceUnits,
        ordersWithManualAdjustment,
        ordersMatchingRecommendation,
      },
      statusDistribution,
      varianceItems,
    };
  }

  private loadBenchmarksFromDisk() {
    const metricsPath = this.resolveMlArtifactPath(
      'results',
      'model_metrics.json',
    );
    const schemaPath = this.resolveMlArtifactPath(
      'models',
      'feature_schema.json',
    );
    if (!metricsPath || !schemaPath) {
      return {
        available: false,
        models: [] as Array<{
          model: string;
          mae: number;
          rmse: number;
          r2: number;
          isActiveModel: boolean;
        }>,
        splitInfo: null as Record<string, unknown> | null,
      };
    }

    try {
      const metricsRaw = JSON.parse(readFileSync(metricsPath, 'utf-8')) as Record<
        string,
        { MAE: number; RMSE: number; R2: number }
      >;
      const schemaRaw = JSON.parse(readFileSync(schemaPath, 'utf-8')) as {
        model_type?: string;
        split_info?: Record<string, unknown>;
      };

      const models = Object.entries(metricsRaw)
        .filter(
          ([, m]) =>
            m &&
            Number.isFinite(m.MAE) &&
            Number.isFinite(m.RMSE) &&
            Number.isFinite(m.R2),
        )
        .map(([model, m]) => ({
          model,
          mae: Math.round(m.MAE * 10000) / 10000,
          rmse: Math.round(m.RMSE * 10000) / 10000,
          r2: Math.round(m.R2 * 10000) / 10000,
          isActiveModel: model === 'Random Forest',
        }))
        .sort((a, b) => b.r2 - a.r2);

      return {
        available: models.length > 0,
        activeModelType: schemaRaw.model_type ?? 'RandomForestRegressor',
        splitInfo: schemaRaw.split_info ?? null,
        models,
      };
    } catch {
      return {
        available: false,
        models: [],
        splitInfo: null,
      };
    }
  }

  getGlobalExplainability() {
    const csvPath = this.resolveMlArtifactPath(
      'results',
      'presentation_assets',
      'shap_feature_importance_ranked.csv',
    );
    const metadataPath = this.resolveMlArtifactPath(
      'results',
      'shap_global_sample_metadata.json',
    );
    const schemaPath = this.resolveMlArtifactPath(
      'models',
      'feature_schema.json',
    );

    if (!csvPath || !metadataPath || !schemaPath) {
      return {
        available: false,
        verified: false,
        statusMessage:
          'Authoritative global SHAP artifacts could not be located on the server.',
        methodology: null,
        features: [],
      };
    }

    try {
      const csvText = readFileSync(csvPath, 'utf-8');
      const metadata = JSON.parse(readFileSync(metadataPath, 'utf-8')) as Record<
        string,
        any
      >;
      const schema = JSON.parse(readFileSync(schemaPath, 'utf-8')) as {
        feature_names?: string[];
        num_features?: number;
        model_type?: string;
      };

      const lines = csvText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
      if (lines.length < 2 || lines[0] !== 'feature,mean_absolute_shap') {
        throw new Error('Unexpected CSV header format.');
      }

      const schemaFeatures = new Set(schema.feature_names ?? []);
      const seenFeatures = new Set<string>();
      const features: Array<{
        rank: number;
        feature: string;
        meanAbsoluteShap: number;
      }> = [];

      for (let i = 1; i < lines.length; i += 1) {
        const commaIdx = lines[i].lastIndexOf(',');
        if (commaIdx <= 0) {
          throw new Error('Malformed CSV row.');
        }
        const feature = lines[i].slice(0, commaIdx).trim();
        const val = Number(lines[i].slice(commaIdx + 1).trim());
        if (!Number.isFinite(val) || val < 0) {
          throw new Error(`Invalid SHAP magnitude for ${feature}.`);
        }
        if (seenFeatures.has(feature)) {
          throw new Error(`Duplicate feature ${feature}.`);
        }
        seenFeatures.add(feature);
        features.push({
          rank: i,
          feature,
          meanAbsoluteShap: val,
        });
      }

      const matchesSchema =
        schemaFeatures.size > 0 &&
        features.length === schemaFeatures.size &&
        features.every((f) => schemaFeatures.has(f.feature)) &&
        metadata.feature_count === schema.num_features &&
        metadata.model === schema.model_type;

      if (!matchesSchema) {
        return {
          available: false,
          verified: false,
          statusMessage:
            'Global SHAP feature set does not match the active model feature schema.',
          methodology: null,
          features: [],
        };
      }

      return {
        available: true,
        verified: true,
        statusMessage:
          'Verified global feature importance aligned with the active RandomForestRegressor 54-feature schema.',
        methodology: {
          model: metadata.model,
          split: metadata.split,
          method: metadata.method,
          scope: metadata.scope,
          testRowCount: metadata.test_row_count,
          selectedRowCount: metadata.selected_row_count,
          featureCount: metadata.feature_count,
          approximationNote: metadata.approximation,
          notCausal: Boolean(metadata.not_causal),
          distinctionNote:
            'Global importance summarizes mean |SHAP| across 300 held-out test observations and reflects overall model behavior—not the cause of any single individual prediction.',
        },
        features,
      };
    } catch {
      return {
        available: false,
        verified: false,
        statusMessage:
          'Global SHAP artifacts failed integrity verification and cannot be displayed.',
        methodology: null,
        features: [],
      };
    }
  }

  getForecastPerformance() {
    const benchmarks = this.loadBenchmarksFromDisk();
    return {
      actualObservationsAvailable: false,
      matchedObservationCount: 0,
      liveOperationalMetrics: null,
      statusMessage:
        'PostgreSQL does not yet contain realized post-forecast actual sales/demand observations matched to predictions. Live operational MAE/RMSE/R² is omitted rather than fabricated.',
      phase1Benchmark: {
        available: benchmarks.available,
        label:
          'Phase 1 Held-Out Chronological Test Benchmark (Static Reference — Not Live Accuracy)',
        evaluationMethodology:
          'Evaluated on the frozen Phase 1 chronological 80/20 test split (15,200 held-out records from 2023-09-01 to 2024-01-30).',
        splitInfo: benchmarks.splitInfo,
        models: benchmarks.models,
      },
    };
  }
}
