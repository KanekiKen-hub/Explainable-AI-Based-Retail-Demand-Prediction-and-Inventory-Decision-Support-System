import {
  Injectable,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
  Logger,
} from '@nestjs/common';
import { CreatePredictionDto } from './dto/create-prediction.dto.js';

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

export interface PredictionResult {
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
}

interface MLPredictionResponse {
  predictedDemand: number;
  explanation: PredictionResult['explanation'];
}

@Injectable()
export class PredictionsService {
  private readonly logger = new Logger(PredictionsService.name);
  private readonly mlServiceUrl =
    process.env.ML_SERVICE_URL ?? 'http://127.0.0.1:8000';

  async predict(dto: CreatePredictionDto): Promise<PredictionResult> {
    const safetyStock = dto.safetyStock ?? DEFAULT_SAFETY_STOCK;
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
      inventoryLevel: dto.inventoryLevel,
      competitorPricing: dto.competitorPricing,
      festivalPeriod: Boolean(dto.festivalPeriod),
      epidemic: Boolean(dto.epidemic ?? false),
      year: dto.year,
      month: dto.month,
      dayOfWeek: dto.dayOfWeek,
    };

    // 2. Call Python ML Microservice
    let predictedDemand: number;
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
      predictedDemand = Math.round(result.predictedDemand * 100) / 100;
      explanation = result.explanation;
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
    // recommendedOrderQuantity = max(0, predictedDemand + safetyStock - currentInventory)
    const recommendedOrderQuantity = Math.max(
      0,
      Math.round(predictedDemand + safetyStock - dto.inventoryLevel),
    );

    const inventoryStatus = this.calculateInventoryStatus(
      dto.inventoryLevel,
      predictedDemand,
      safetyStock,
    );

    return {
      predictedDemand,
      explanation,
      currentInventory: dto.inventoryLevel,
      safetyStock,
      recommendedOrderQuantity,
      recommendedOrder: recommendedOrderQuantity,
      inventoryStatus,
      effectivePrice,
      competitivePriceDiff,
    };
  }

  private calculateInventoryStatus(
    currentInventory: number,
    predictedDemand: number,
    safetyStock: number,
  ): InventoryStatus {
    const coverageRatio = currentInventory / (predictedDemand + safetyStock);
    if (coverageRatio >= 1.5) return 'OVERSTOCK';
    if (coverageRatio >= 1.0) return 'HEALTHY_STOCK';
    if (coverageRatio >= 0.6) return 'LOW_STOCK';
    return 'REORDER_RECOMMENDED';
  }
}
