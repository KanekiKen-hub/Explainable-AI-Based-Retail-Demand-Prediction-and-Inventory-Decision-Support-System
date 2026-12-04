import {
  Injectable,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
  Logger,
} from '@nestjs/common';
import { CreatePredictionDto } from './dto/create-prediction.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { validateAndSanitizeExplanation } from './explanation-snapshot.js';

/**
 * DEFAULT SAFETY STOCK (units)
 * Configurable fallback for inventory buffering.
 */
const DEFAULT_SAFETY_STOCK = 20;

export type InventoryStatus =
  | 'HEALTHY_STOCK'
  | 'LOW_STOCK'
  | 'REORDER_RECOMMENDED'
  | 'OVERSTOCK';

export type SafetyStockMethod =
  | 'USER_PROVIDED'
  | 'CONFIGURED_FALLBACK';

export interface PredictionResult {
  predictionId?: string;
  predictedDemand: number;
  explanation: {
    baseValue: number;
    features: {
      feature: string;
      featureValue: number;
      shapValue: number;
      effect: 'increases' | 'decreases' | 'no_change';
    }[];
  };
  currentInventory: number;
  safetyStock: number;
  recommendedOrderQuantity: number;
  recommendedOrder: number;
  inventoryStatus: InventoryStatus;
  effectivePrice: number;
  competitivePriceDiff: number;
  safetyStockMethod: SafetyStockMethod;
  leadTimeAvailable: false;
  safetyStockAssumption: string;
}

interface MLPredictionResponse {
  predictedDemand: number;
  rawPredictedDemand?: number;
  explanation: PredictionResult['explanation'];
}

@Injectable()
export class PredictionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventoryService: InventoryService,
  ) {}

  private readonly logger = new Logger(PredictionsService.name);
  private readonly mlServiceUrl =
    process.env.ML_SERVICE_URL ?? 'http://127.0.0.1:8000';

  async predict(dto: CreatePredictionDto): Promise<PredictionResult> {
    // 1. Validate product, store, and persisted inventory against the database
    const product = await this.prisma.product.findUnique({
      where: { id: dto.productId },
    });
    if (!product || !product.active) {
      throw new HttpException(
        `Product ${dto.productId} is unsupported or inactive.`,
        HttpStatus.BAD_REQUEST,
      );
    }
    if (product.category !== dto.category) {
      throw new HttpException(
        `Category ${dto.category} does not match product ${dto.productId} (${product.category}).`,
        HttpStatus.BAD_REQUEST,
      );
    }

    const store = await this.prisma.store.findUnique({
      where: { id: dto.storeId },
    });
    if (!store || !store.active) {
      throw new HttpException(
        `Store ${dto.storeId} is unsupported or inactive.`,
        HttpStatus.BAD_REQUEST,
      );
    }

    const inventory = await this.inventoryService.getPair(
      dto.productId,
      dto.storeId,
    );
    const currentInventory = inventory.currentStock;
    const safetyStockMethod: SafetyStockMethod =
      dto.safetyStock !== undefined ? 'USER_PROVIDED' : 'CONFIGURED_FALLBACK';
    const safetyStock =
      dto.safetyStock ??
      inventory.safetyStock ??
      DEFAULT_SAFETY_STOCK;
    const safetyStockAssumption =
      safetyStockMethod === 'USER_PROVIDED'
        ? 'User-provided safety stock; not statistically calculated and no lead-time/variability data is available.'
        : inventory.safetyStock !== null &&
            inventory.safetyStock !== undefined
          ? 'Configured inventory safety stock; not statistically calibrated and no lead-time/variability data is available.'
          : 'Fixed 20-unit fallback; not statistically calculated and no lead-time/variability data is available.';
    const effectivePrice =
      Math.round(dto.price * (1 - dto.discount / 100) * 100) / 100;
    const competitivePriceDiff =
      Math.round((effectivePrice - dto.competitorPricing) * 100) / 100;

    // 1. Prepare ML inference payload
    const mlPayload = {
      storeId: dto.storeId,
      productId: dto.productId,
      category: dto.category,
      region: dto.region,
      price: dto.price,
      discount: dto.discount,
      promotion: Boolean(dto.promotion),
      weatherCondition: dto.weatherCondition,
      seasonality: dto.seasonality,
      inventoryLevel: currentInventory,
      competitorPricing: dto.competitorPricing,
      forecastDate: dto.forecastDate,
      festivalPeriod: Boolean(dto.festivalPeriod),
      epidemic: Boolean(dto.epidemic ?? false),
      year: dto.year,
      month: dto.month,
      dayOfWeek: dto.dayOfWeek,
    };

    // 2. Call Python ML Microservice
    let predictedDemand: number;
    let rawPredictedDemand: number;
    let explanation: PredictionResult['explanation'];
    try {
      const response = await fetch(`${this.mlServiceUrl}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mlPayload),
        signal: AbortSignal.timeout(60000),
      });

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.error(
          `Python ML service returned status ${response.status}: ${errorText}`,
        );
        throw new HttpException(
          `ML Prediction failed: ${errorText}`,
          response.status >= 500
            ? HttpStatus.SERVICE_UNAVAILABLE
            : HttpStatus.BAD_REQUEST,
        );
      }

      const result = (await response.json()) as MLPredictionResponse;
      if (
        typeof result.predictedDemand !== 'number' ||
        !Number.isFinite(result.predictedDemand)
      ) {
        throw new HttpException(
          'ML prediction response contained an invalid predictedDemand.',
          HttpStatus.BAD_GATEWAY,
        );
      }
      if (
        result.rawPredictedDemand !== undefined &&
        !Number.isFinite(result.rawPredictedDemand)
      ) {
        throw new HttpException(
          'ML prediction response contained an invalid rawPredictedDemand.',
          HttpStatus.BAD_GATEWAY,
        );
      }
      try {
        explanation = validateAndSanitizeExplanation(result.explanation);
      } catch (validationError: any) {
        throw new HttpException(
          `ML prediction response contained an invalid SHAP explanation: ${validationError?.message || 'malformed payload'}`,
          HttpStatus.BAD_GATEWAY,
        );
      }
      predictedDemand = Math.round(
        Math.max(0, result.predictedDemand) * 100,
      ) / 100;
      rawPredictedDemand =
        result.rawPredictedDemand !== undefined
          ? Math.max(0, result.rawPredictedDemand)
          : predictedDemand;
    } catch (err: any) {
      if (err instanceof HttpException) {
        throw err;
      }
      this.logger.error(
        `Failed to communicate with ML service at ${this.mlServiceUrl}: ${err?.message || err}`,
      );
      throw new ServiceUnavailableException(
        'The Machine Learning prediction service is currently unavailable. Please verify the Python ML service is running.',
      );
    }

    // 3. Inventory Decision Engine Calculation (Backend Logic)
    // The raw model demand and raw safety stock determine the requirement.
    // Only the final whole-unit order quantity is rounded up.
    const recommendedOrderQuantity = Math.ceil(
      Math.max(0, rawPredictedDemand + safetyStock - currentInventory),
    );

    const inventoryStatus = this.calculateInventoryStatus(
      currentInventory,
      rawPredictedDemand,
      safetyStock,
    );

    // 4. Persist completed prediction & snapshot inside a database transaction
    // strictly after ML inference and order calculation succeed.
    let predictionId: string;
    try {
      const record = await this.prisma.$transaction(async (tx) => {
        return tx.predictionHistory.create({
          data: {
            productId: dto.productId,
            storeId: dto.storeId,
            forecastDate: new Date(`${dto.forecastDate}T00:00:00.000Z`),
            predictedDemand,
            rawPredictedDemand,
            currentInventory,
            safetyStock,
            safetyStockSource: safetyStockMethod,
            recommendedOrderQty: recommendedOrderQuantity,
            modelIdentifier: 'random_forest_demand_model.pkl',
            inputSnapshot: {
              ...dto,
              inventoryLevel: currentInventory,
              effectiveSafetyStock: safetyStock,
              effectivePrice,
              competitivePriceDiff,
              inventoryStatus,
            },
            explanationSnapshot: explanation as unknown as Record<string, any>,
          },
        });
      });
      predictionId = record.id;
    } catch (error) {
      this.logger.error(`Failed to persist prediction history: ${error}`);
      throw new ServiceUnavailableException(
        'Prediction completed but could not be persisted. No successful prediction response was returned.',
      );
    }

    return {
      predictionId,
      predictedDemand,
      explanation,
      currentInventory,
      safetyStock,
      recommendedOrderQuantity,
      recommendedOrder: recommendedOrderQuantity,
      inventoryStatus,
      effectivePrice,
      competitivePriceDiff,
      safetyStockMethod,
      leadTimeAvailable: false,
      safetyStockAssumption,
    };
  }

  private calculateInventoryStatus(
    currentInventory: number,
    predictedDemand: number,
    safetyStock: number,
  ): InventoryStatus {
    const denominator = predictedDemand + safetyStock;
    if (denominator <= 0) {
      return currentInventory > 0 ? 'OVERSTOCK' : 'REORDER_RECOMMENDED';
    }
    const coverageRatio = currentInventory / denominator;
    if (coverageRatio >= 1.5) return 'OVERSTOCK';
    if (coverageRatio >= 1.0) return 'HEALTHY_STOCK';
    if (coverageRatio >= 0.6) return 'LOW_STOCK';
    return 'REORDER_RECOMMENDED';
  }
}
