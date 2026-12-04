import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  ValidatedShapExplanation,
  validateAndSanitizeExplanation,
} from '../explanation-snapshot.js';

export type StoredExplanationStatus =
  | 'AVAILABLE'
  | 'NOT_AVAILABLE'
  | 'UNAVAILABLE_INVALID';

export interface PredictionHistoryFilters {
  productId?: string;
  storeId?: string;
  from?: string;
  to?: string;
  page: number;
  limit: number;
}

const HISTORY_INCLUDE = {
  product: { select: { id: true, name: true, category: true } },
  store: { select: { id: true, name: true, region: true } },
} as const;

@Injectable()
export class PredictionHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  private parseDateBound(value: string | undefined, endOfDay: boolean): Date | undefined {
    if (!value) return undefined;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new BadRequestException(`Invalid date "${value}". Expected YYYY-MM-DD.`);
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

  async list(filters: PredictionHistoryFilters) {
    const from = this.parseDateBound(filters.from, false);
    const to = this.parseDateBound(filters.to, true);
    if (from && to && from > to) {
      throw new BadRequestException('from date cannot be after to date.');
    }
    const page = Math.max(1, filters.page);
    const limit = Math.min(100, Math.max(1, filters.limit));
    const where: any = {
      ...(filters.productId ? { productId: filters.productId } : {}),
      ...(filters.storeId ? { storeId: filters.storeId } : {}),
      ...((from || to)
        ? {
            forecastDate: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.predictionHistory.findMany({
        where,
        include: HISTORY_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.predictionHistory.count({ where }),
    ]);
    return {
      items: items.map((item) => this.serialize(item)),
      total,
      page,
      limit,
    };
  }

  async get(id: string) {
    const item = await this.prisma.predictionHistory.findUnique({
      where: { id },
      include: HISTORY_INCLUDE,
    });
    if (!item) throw new NotFoundException(`Prediction ${id} was not found.`);
    return this.serialize(item, true);
  }

  async getExplanation(id: string) {
    const item = await this.prisma.predictionHistory.findUnique({
      where: { id },
      include: HISTORY_INCLUDE,
    });
    if (!item) {
      throw new NotFoundException(`Prediction ${id} was not found.`);
    }

    let explanationStatus: StoredExplanationStatus = 'NOT_AVAILABLE';
    let explanation: ValidatedShapExplanation | null = null;
    let statusMessage =
      'No SHAP explanation snapshot was stored for this historical prediction record.';

    if (
      item.explanationSnapshot !== null &&
      item.explanationSnapshot !== undefined
    ) {
      try {
        explanation = validateAndSanitizeExplanation(item.explanationSnapshot);
        explanationStatus = 'AVAILABLE';
        statusMessage =
          'Persisted TreeExplainer SHAP explanation retrieved from database.';
      } catch {
        explanationStatus = 'UNAVAILABLE_INVALID';
        explanation = null;
        statusMessage =
          'Stored explanation payload failed validation and cannot be displayed.';
      }
    }

    return {
      predictionId: item.id,
      productId: item.productId,
      storeId: item.storeId,
      product: item.product ?? null,
      store: item.store ?? null,
      forecastDate: item.forecastDate,
      predictedDemand: Number(item.predictedDemand),
      rawPredictedDemand:
        item.rawPredictedDemand === null
          ? null
          : Number(item.rawPredictedDemand),
      currentInventory: item.currentInventory,
      safetyStock: Number(item.safetyStock),
      safetyStockSource: item.safetyStockSource,
      recommendedOrderQty: item.recommendedOrderQty,
      modelIdentifier: item.modelIdentifier,
      createdAt: item.createdAt,
      inputSnapshot: item.inputSnapshot,
      explanationStatus,
      explanationAvailable: explanationStatus === 'AVAILABLE',
      explanation,
      statusMessage,
    };
  }

  private serialize(item: any, includeExplanation = false) {
    const { explanationSnapshot, ...rest } = item;
    return {
      ...rest,
      predictedDemand: Number(item.predictedDemand),
      rawPredictedDemand:
        item.rawPredictedDemand === null
          ? null
          : Number(item.rawPredictedDemand),
      safetyStock: Number(item.safetyStock),
      hasExplanation:
        explanationSnapshot !== null && explanationSnapshot !== undefined,
      ...(includeExplanation
        ? { explanationSnapshot: explanationSnapshot ?? null }
        : {}),
    };
  }
}
