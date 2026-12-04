import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PurchaseOrderStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { UpdateInventoryDto } from './dto/update-inventory.dto.js';
import {
  GetInventoryIntelligenceQueryDto,
  InventoryIntelligenceSort,
  InventoryIntelligenceStatus,
} from './dto/get-inventory-intelligence-query.dto.js';

const INCOMING_PO_STATUSES: PurchaseOrderStatus[] = [
  PurchaseOrderStatus.APPROVED,
  PurchaseOrderStatus.ORDERED,
  PurchaseOrderStatus.PARTIALLY_RECEIVED,
];

export interface IncomingPurchaseOrderRef {
  purchaseOrderId: string;
  poNumber: string;
  status: PurchaseOrderStatus;
  outstandingQuantity: number;
  expectedDeliveryDate: Date | null;
}

export interface InventoryIntelligenceItem {
  inventoryId: string | null;
  productId: string;
  storeId: string;
  product: {
    id: string;
    name: string;
    category: string;
    sku: string;
    unitPrice: number;
    active: boolean;
  } | null;
  store: {
    id: string;
    name: string;
    region: string;
    location: string | null;
    active: boolean;
  } | null;
  missingInventory: boolean;
  currentStock: number | null;
  reorderLevel: number | null;
  configuredSafetyStock: number | null;
  effectiveSafetyStock: number | null;
  safetyStockSource: string | null;
  latestPredictionId: string | null;
  forecastDate: string | null;
  forecastCreatedAt: string | null;
  modelIdentifier: string | null;
  hasExplanation: boolean;
  predictedDemand: number | null;
  rawPredictedDemand: number | null;
  predictionCurrentInventory: number | null;
  originalRecommendedOrderQty: number | null;
  incomingOrderQty: number;
  incomingPurchaseOrders: IncomingPurchaseOrderRef[];
  effectiveAvailableStock: number | null;
  inventoryPosition: number | null;
  remainingReplenishment: number | null;
  status: InventoryIntelligenceStatus;
  lastUpdatedAt: Date | null;
}

export interface InventoryIntelligenceResponse {
  summary: {
    totalPositions: number;
    configuredInventoryCount: number;
    totalUnitsInStock: number;
    replenishmentRequiredCount: number;
    outOfStockCount: number;
    lowStockCount: number;
    incomingStockCount: number;
    adequateStockCount: number;
    noForecastCount: number;
    insufficientDataCount: number;
    totalOutstandingIncomingUnits: number;
    totalRemainingReplenishmentUnits: number;
  };
  totalCount: number;
  filteredCount: number;
  items: InventoryIntelligenceItem[];
}

const INVENTORY_INCLUDE = {
  product: {
    select: {
      id: true,
      name: true,
      category: true,
      sku: true,
      unitPrice: true,
      active: true,
    },
  },
  store: {
    select: {
      id: true,
      name: true,
      region: true,
      location: true,
      active: true,
    },
  },
} as const;

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  private serialize(record: any) {
    return {
      id: record.id,
      productId: record.productId,
      storeId: record.storeId,
      currentStock: record.currentStock,
      reorderLevel: record.reorderLevel,
      safetyStock:
        record.safetyStock === null ? null : Number(record.safetyStock),
      lastUpdatedAt: record.lastUpdatedAt,
      ...(record.product
        ? {
            product: {
              id: record.product.id,
              name: record.product.name,
              category: record.product.category,
              sku: record.product.sku,
              unitPrice: Number(record.product.unitPrice),
              active: record.product.active,
            },
          }
        : {}),
      ...(record.store
        ? {
            store: {
              id: record.store.id,
              name: record.store.name,
              region: record.store.region,
              location: record.store.location,
              active: record.store.active,
            },
          }
        : {}),
    };
  }

  async getAll(filters: { storeId?: string; productId?: string } = {}) {
    const records = await this.prisma.inventory.findMany({
      where: {
        ...(filters.storeId ? { storeId: filters.storeId } : {}),
        ...(filters.productId ? { productId: filters.productId } : {}),
      },
      include: INVENTORY_INCLUDE,
      orderBy: [{ storeId: 'asc' }, { productId: 'asc' }],
    });
    return records.map((record) => this.serialize(record));
  }

  async getByProduct(productId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });
    if (!product) {
      throw new NotFoundException(`Product ${productId} was not found.`);
    }
    const records = await this.prisma.inventory.findMany({
      where: { productId },
      include: INVENTORY_INCLUDE,
      orderBy: { storeId: 'asc' },
    });
    return records.map((record) => this.serialize(record));
  }

  async getByStore(storeId: string) {
    const store = await this.prisma.store.findUnique({ where: { id: storeId } });
    if (!store) throw new NotFoundException(`Store ${storeId} was not found.`);
    const records = await this.prisma.inventory.findMany({
      where: { storeId },
      include: INVENTORY_INCLUDE,
      orderBy: { productId: 'asc' },
    });
    return records.map((record) => this.serialize(record));
  }

  async getPair(productId: string, storeId: string) {
    const record = await this.prisma.inventory.findUnique({
      where: { productId_storeId: { productId, storeId } },
      include: INVENTORY_INCLUDE,
    });
    if (!record) {
      throw new NotFoundException(
        `Inventory is not configured for product ${productId} at store ${storeId}.`,
      );
    }
    return this.serialize(record);
  }

  async upsertPair(productId: string, storeId: string, dto: UpdateInventoryDto) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new NotFoundException(`Product ${productId} was not found.`);
    const store = await this.prisma.store.findUnique({ where: { id: storeId } });
    if (!store) throw new NotFoundException(`Store ${storeId} was not found.`);

    const record = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.inventory.findUnique({
        where: { productId_storeId: { productId, storeId } },
      });
      if (existing) {
        return tx.inventory.update({
          where: { productId_storeId: { productId, storeId } },
          data: dto,
          include: INVENTORY_INCLUDE,
        });
      }
      if (dto.currentStock === undefined) {
        throw new ConflictException(
          'currentStock is required when configuring a new product-store inventory record.',
        );
      }
      return tx.inventory.create({
        data: {
          productId,
          storeId,
          currentStock: dto.currentStock,
          reorderLevel: dto.reorderLevel ?? null,
          safetyStock: dto.safetyStock ?? null,
        },
        include: INVENTORY_INCLUDE,
      });
    });

    return this.serialize(record);
  }

  private classifyIntelligenceStatus(params: {
    currentStock: number | null;
    reorderLevel: number | null;
    incomingOrderQty: number;
    hasPrediction: boolean;
    effectiveSafetyStock: number | null;
    rawPredictedDemand: number | null;
    remainingReplenishment: number | null;
  }): InventoryIntelligenceStatus {
    const {
      currentStock,
      reorderLevel,
      incomingOrderQty,
      hasPrediction,
      effectiveSafetyStock,
      rawPredictedDemand,
      remainingReplenishment,
    } = params;

    if (currentStock === null) {
      return 'INSUFFICIENT_DATA';
    }
    if (
      hasPrediction &&
      (effectiveSafetyStock === null || rawPredictedDemand === null)
    ) {
      return 'INSUFFICIENT_DATA';
    }
    if (currentStock === 0) {
      return 'OUT_OF_STOCK';
    }
    if (hasPrediction && remainingReplenishment !== null && remainingReplenishment > 0) {
      return 'REPLENISHMENT_REQUIRED';
    }
    if (incomingOrderQty > 0) {
      return 'INCOMING_STOCK';
    }
    if (reorderLevel !== null && currentStock <= reorderLevel) {
      return 'LOW_STOCK';
    }
    if (!hasPrediction) {
      return 'NO_FORECAST';
    }
    return 'ADEQUATE_STOCK';
  }

  private sortIntelligenceItems(
    items: InventoryIntelligenceItem[],
    sortBy: InventoryIntelligenceSort = 'default',
  ): InventoryIntelligenceItem[] {
    const sorted = [...items];
    switch (sortBy) {
      case 'lowest_stock':
        return sorted.sort((a, b) => {
          if (a.currentStock === null && b.currentStock === null) return 0;
          if (a.currentStock === null) return 1;
          if (b.currentStock === null) return -1;
          return a.currentStock - b.currentStock;
        });
      case 'highest_replenishment':
        return sorted.sort((a, b) => {
          const remA = a.remainingReplenishment ?? -1;
          const remB = b.remainingReplenishment ?? -1;
          if (remB !== remA) return remB - remA;
          const stockA = a.currentStock ?? Number.MAX_SAFE_INTEGER;
          const stockB = b.currentStock ?? Number.MAX_SAFE_INTEGER;
          return stockA - stockB;
        });
      case 'highest_demand':
        return sorted.sort(
          (a, b) => (b.predictedDemand ?? -1) - (a.predictedDemand ?? -1),
        );
      case 'largest_incoming':
        return sorted.sort((a, b) => b.incomingOrderQty - a.incomingOrderQty);
      default:
        return sorted.sort(
          (a, b) =>
            a.storeId.localeCompare(b.storeId) ||
            a.productId.localeCompare(b.productId),
        );
    }
  }

  async getIntelligence(
    query: GetInventoryIntelligenceQueryDto = {},
  ): Promise<InventoryIntelligenceResponse> {
    const [inventories, latestPredictions, incomingPoItems] = await Promise.all([
      this.prisma.inventory.findMany({
        where: {
          ...(query.storeId ? { storeId: query.storeId } : {}),
          ...(query.productId ? { productId: query.productId } : {}),
          ...(query.category ? { product: { category: query.category } } : {}),
        },
        include: INVENTORY_INCLUDE,
        orderBy: [{ storeId: 'asc' }, { productId: 'asc' }],
      }),
      this.prisma.predictionHistory.findMany({
        where: {
          ...(query.storeId ? { storeId: query.storeId } : {}),
          ...(query.productId ? { productId: query.productId } : {}),
          ...(query.category ? { product: { category: query.category } } : {}),
        },
        distinct: ['productId', 'storeId'],
        orderBy: [
          { productId: 'asc' },
          { storeId: 'asc' },
          { createdAt: 'desc' },
        ],
        select: {
          id: true,
          productId: true,
          storeId: true,
          forecastDate: true,
          predictedDemand: true,
          rawPredictedDemand: true,
          currentInventory: true,
          safetyStock: true,
          safetyStockSource: true,
          recommendedOrderQty: true,
          modelIdentifier: true,
          explanationSnapshot: true,
          createdAt: true,
          product: INVENTORY_INCLUDE.product,
          store: INVENTORY_INCLUDE.store,
        },
      }),
      this.prisma.purchaseOrderItem.findMany({
        where: {
          purchaseOrder: {
            status: { in: INCOMING_PO_STATUSES },
            ...(query.storeId ? { storeId: query.storeId } : {}),
          },
          ...(query.productId ? { productId: query.productId } : {}),
          ...(query.category ? { product: { category: query.category } } : {}),
        },
        select: {
          productId: true,
          orderedQuantity: true,
          receivedQuantity: true,
          product: INVENTORY_INCLUDE.product,
          purchaseOrder: {
            select: {
              id: true,
              poNumber: true,
              storeId: true,
              status: true,
              expectedDeliveryDate: true,
              store: INVENTORY_INCLUDE.store,
            },
          },
        },
      }),
    ]);

    const invMap = new Map<string, (typeof inventories)[number]>();
    for (const inv of inventories) {
      invMap.set(`${inv.productId}::${inv.storeId}`, inv);
    }

    const predMap = new Map<string, (typeof latestPredictions)[number]>();
    for (const pred of latestPredictions) {
      const key = `${pred.productId}::${pred.storeId}`;
      if (!predMap.has(key)) {
        predMap.set(key, pred);
      }
    }

    const incomingMap = new Map<
      string,
      {
        qty: number;
        orders: IncomingPurchaseOrderRef[];
        product: any;
        store: any;
      }
    >();
    for (const item of incomingPoItems) {
      const outstanding = Math.max(
        0,
        item.orderedQuantity - item.receivedQuantity,
      );
      if (outstanding <= 0) continue;
      const storeId = item.purchaseOrder.storeId;
      const key = `${item.productId}::${storeId}`;
      const existing = incomingMap.get(key) ?? {
        qty: 0,
        orders: [],
        product: item.product,
        store: item.purchaseOrder.store,
      };
      existing.qty += outstanding;
      existing.orders.push({
        purchaseOrderId: item.purchaseOrder.id,
        poNumber: item.purchaseOrder.poNumber,
        status: item.purchaseOrder.status,
        outstandingQuantity: outstanding,
        expectedDeliveryDate: item.purchaseOrder.expectedDeliveryDate,
      });
      incomingMap.set(key, existing);
    }

    const allKeys = new Set<string>([
      ...invMap.keys(),
      ...predMap.keys(),
      ...incomingMap.keys(),
    ]);

    const positions: InventoryIntelligenceItem[] = [];
    for (const key of allKeys) {
      const inv = invMap.get(key) ?? null;
      const pred = predMap.get(key) ?? null;
      const incoming = incomingMap.get(key) ?? null;

      const rawProduct = inv?.product ?? pred?.product ?? incoming?.product ?? null;
      const rawStore = inv?.store ?? pred?.store ?? incoming?.store ?? null;
      const productId = inv?.productId ?? pred?.productId ?? key.split('::')[0];
      const storeId = inv?.storeId ?? pred?.storeId ?? key.split('::')[1];

      const currentStock = inv ? inv.currentStock : null;
      const reorderLevel = inv ? inv.reorderLevel : null;
      const configuredSafetyStock =
        inv && inv.safetyStock !== null && inv.safetyStock !== undefined
          ? Number(inv.safetyStock)
          : null;

      const hasPrediction = pred !== null;
      const predictedDemand =
        pred && pred.predictedDemand !== null && pred.predictedDemand !== undefined
          ? Number(pred.predictedDemand)
          : null;
      const rawPredictedDemand =
        pred && (pred.rawPredictedDemand ?? pred.predictedDemand) !== null &&
        (pred.rawPredictedDemand ?? pred.predictedDemand) !== undefined
          ? Number(pred.rawPredictedDemand ?? pred.predictedDemand)
          : null;

      const predSafetyStock =
        pred && pred.safetyStock !== null && pred.safetyStock !== undefined
          ? Number(pred.safetyStock)
          : null;
      const effectiveSafetyStock =
        configuredSafetyStock !== null ? configuredSafetyStock : predSafetyStock;
      const safetyStockSource =
        configuredSafetyStock !== null
          ? 'INVENTORY_CONFIGURED'
          : pred
            ? pred.safetyStockSource
            : null;

      const originalRecommendedOrderQty =
        pred &&
        pred.recommendedOrderQty !== null &&
        pred.recommendedOrderQty !== undefined
          ? pred.recommendedOrderQty
          : null;

      const incomingOrderQty = incoming?.qty ?? 0;
      const effectiveAvailableStock =
        currentStock !== null ? currentStock + incomingOrderQty : null;
      const inventoryPosition = effectiveAvailableStock;

      const remainingReplenishment =
        effectiveAvailableStock !== null &&
        rawPredictedDemand !== null &&
        effectiveSafetyStock !== null
          ? Math.ceil(
              Math.max(
                0,
                rawPredictedDemand + effectiveSafetyStock - effectiveAvailableStock,
              ),
            )
          : null;

      const status = this.classifyIntelligenceStatus({
        currentStock,
        reorderLevel,
        incomingOrderQty,
        hasPrediction,
        effectiveSafetyStock,
        rawPredictedDemand,
        remainingReplenishment,
      });

      positions.push({
        inventoryId: inv?.id ?? null,
        productId,
        storeId,
        product: rawProduct
          ? {
              id: rawProduct.id,
              name: rawProduct.name,
              category: rawProduct.category,
              sku: rawProduct.sku,
              unitPrice: Number(rawProduct.unitPrice),
              active: rawProduct.active,
            }
          : null,
        store: rawStore
          ? {
              id: rawStore.id,
              name: rawStore.name,
              region: rawStore.region,
              location: rawStore.location,
              active: rawStore.active,
            }
          : null,
        missingInventory: inv === null,
        currentStock,
        reorderLevel,
        configuredSafetyStock,
        effectiveSafetyStock,
        safetyStockSource,
        latestPredictionId: pred?.id ?? null,
        forecastDate: pred
          ? new Date(pred.forecastDate).toISOString().slice(0, 10)
          : null,
        forecastCreatedAt: pred ? new Date(pred.createdAt).toISOString() : null,
        modelIdentifier: pred?.modelIdentifier ?? null,
        hasExplanation:
          pred !== null &&
          pred.explanationSnapshot !== null &&
          pred.explanationSnapshot !== undefined,
        predictedDemand,
        rawPredictedDemand,
        predictionCurrentInventory: pred?.currentInventory ?? null,
        originalRecommendedOrderQty,
        incomingOrderQty,
        incomingPurchaseOrders: incoming?.orders ?? [],
        effectiveAvailableStock,
        inventoryPosition,
        remainingReplenishment,
        status,
        lastUpdatedAt: inv?.lastUpdatedAt ?? null,
      });
    }

    const summary = {
      totalPositions: positions.length,
      configuredInventoryCount: positions.filter((p) => !p.missingInventory).length,
      totalUnitsInStock: positions.reduce(
        (sum, p) => sum + (p.currentStock ?? 0),
        0,
      ),
      replenishmentRequiredCount: positions.filter(
        (p) =>
          p.remainingReplenishment !== null && p.remainingReplenishment > 0,
      ).length,
      outOfStockCount: positions.filter((p) => p.status === 'OUT_OF_STOCK').length,
      lowStockCount: positions.filter((p) => p.status === 'LOW_STOCK').length,
      incomingStockCount: positions.filter((p) => p.incomingOrderQty > 0).length,
      adequateStockCount: positions.filter((p) => p.status === 'ADEQUATE_STOCK')
        .length,
      noForecastCount: positions.filter((p) => p.status === 'NO_FORECAST').length,
      insufficientDataCount: positions.filter(
        (p) => p.status === 'INSUFFICIENT_DATA',
      ).length,
      totalOutstandingIncomingUnits: positions.reduce(
        (sum, p) => sum + p.incomingOrderQty,
        0,
      ),
      totalRemainingReplenishmentUnits: positions.reduce(
        (sum, p) => sum + (p.remainingReplenishment ?? 0),
        0,
      ),
    };

    const filtered = positions.filter((p) => {
      if (query.status && p.status !== query.status) return false;
      if (query.hasForecast === 'true' && !p.latestPredictionId) return false;
      if (query.hasForecast === 'false' && p.latestPredictionId) return false;
      if (
        query.needsReplenishment === 'true' &&
        !(p.remainingReplenishment !== null && p.remainingReplenishment > 0)
      ) {
        return false;
      }
      if (
        query.needsReplenishment === 'false' &&
        p.remainingReplenishment !== null &&
        p.remainingReplenishment > 0
      ) {
        return false;
      }
      return true;
    });

    const sorted = this.sortIntelligenceItems(filtered, query.sortBy);

    return {
      summary,
      totalCount: positions.length,
      filteredCount: sorted.length,
      items: sorted,
    };
  }
}
