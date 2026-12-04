import { HttpException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { PredictionsService } from './predictions.service.js';
import { PredictionsModule } from './predictions.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { CreatePredictionDto } from './dto/create-prediction.dto.js';

function createPredictionServiceDeps(currentStock = 50, safetyStock: number | null = null) {
  const createdRecords: any[] = [];
  const prisma: any = {
    product: {
      findUnique: vi.fn().mockResolvedValue({
        id: 'P0001',
        category: 'Electronics',
        active: true,
      }),
    },
    store: {
      findUnique: vi.fn().mockResolvedValue({
        id: 'S001',
        region: 'North',
        active: true,
      }),
    },
    $transaction: vi.fn(async (fn: (tx: any) => Promise<any>) => {
      const tx = {
        predictionHistory: {
          create: vi.fn(async ({ data }: { data: any }) => {
            const record = { id: 'pred-test-1', ...data };
            createdRecords.push(record);
            return record;
          }),
        },
      };
      return fn(tx);
    }),
  };
  const inventoryService: any = {
    getPair: vi.fn().mockResolvedValue({
      productId: 'P0001',
      storeId: 'S001',
      currentStock,
      safetyStock,
    }),
  };
  return { prisma, inventoryService, createdRecords };
}

describe('PredictionsService', () => {
  const validDto = plainToInstance(CreatePredictionDto, {
    storeId: 'S001',
    productId: 'P0001',
    category: 'Electronics',
    region: 'North',
    price: 15.75,
    discount: 10,
    promotion: true,
    weatherCondition: 'Sunny',
    seasonality: 'Winter',
    festivalPeriod: true,
    inventoryLevel: 50,
    competitorPricing: 16.205,
    safetyStock: 20,
    epidemic: false,
    forecastDate: '2023-08-31',
    year: 2023,
    month: 8,
    dayOfWeek: 3,
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects unknown categorical values', async () => {
    const dto = plainToInstance(CreatePredictionDto, {
      ...validDto,
      productId: 'P9999',
    });
    const errors = await validate(dto);
    expect(errors.some((error) => error.property === 'productId')).toBe(true);
  });

  it('rejects catalog product/category mismatches and training-domain extremes', async () => {
    const categoryMismatch = plainToInstance(CreatePredictionDto, {
      ...validDto,
      category: 'Groceries',
    });
    const extremePrice = plainToInstance(CreatePredictionDto, {
      ...validDto,
      price: 1e9,
    });
    const missingDate = plainToInstance(CreatePredictionDto, {
      ...validDto,
      forecastDate: undefined,
    });

    expect((await validate(categoryMismatch)).some((error) => error.property === 'category')).toBe(true);
    expect((await validate(extremePrice)).some((error) => error.property === 'price')).toBe(true);
    expect((await validate(missingDate)).some((error) => error.property === 'forecastDate')).toBe(true);
  });

  it('rejects blank required numeric fields rather than coercing them to zero', async () => {
    const blankInventory = plainToInstance(CreatePredictionDto, {
      ...validDto,
      inventoryLevel: '',
    });
    const blankDay = plainToInstance(CreatePredictionDto, {
      ...validDto,
      dayOfWeek: '',
    });
    const blankDiscount = plainToInstance(CreatePredictionDto, {
      ...validDto,
      discount: '',
    });
    const booleanDiscount = plainToInstance(CreatePredictionDto, {
      ...validDto,
      discount: true,
    });

    expect((await validate(blankInventory)).some((error) => error.property === 'inventoryLevel')).toBe(true);
    expect((await validate(blankDay)).some((error) => error.property === 'dayOfWeek')).toBe(true);
    expect((await validate(blankDiscount)).some((error) => error.property === 'discount')).toBe(true);
    expect((await validate(booleanDiscount)).some((error) => error.property === 'discount')).toBe(true);
  });

  it('accepts inclusive numerical training boundaries when derived features remain in range', async () => {
    const dto = plainToInstance(CreatePredictionDto, {
      ...validDto,
      price: 4.74,
      discount: 0,
      inventoryLevel: 2267,
      forecastDate: '2023-08-31',
      year: 2023,
      month: 8,
      dayOfWeek: 3,
    });

    expect(await validate(dto)).toEqual([]);
  });

  it('rejects negative inventory and safety stock', async () => {
    const dto = plainToInstance(CreatePredictionDto, {
      ...validDto,
      inventoryLevel: -1,
      safetyStock: -20,
    });
    const errors = await validate(dto);
    expect(errors.some((error) => error.property === 'inventoryLevel')).toBe(true);
    expect(errors.some((error) => error.property === 'safetyStock')).toBe(true);
  });

  it('calculates a non-negative order from the actual model response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          predictedDemand: 100,
          explanation: {
            baseValue: 50,
            features: [
              {
                feature: 'Inventory Level',
                featureValue: 50,
                shapValue: 50,
                effect: 'increases',
              },
            ],
          },
        }),
      }),
    );

    const { prisma, inventoryService } = createPredictionServiceDeps(50, null);
    const service = new PredictionsService(prisma, inventoryService);
    const result = await service.predict(validDto);

    expect(result.predictedDemand).toBe(100);
    expect(result.recommendedOrderQuantity).toBe(70);
    expect(result.currentInventory).toBe(50);
    expect(result.safetyStock).toBe(20);
    expect(result.safetyStockMethod).toBe('USER_PROVIDED');
  });

  it('uses fractional raw demand and safety stock, rounding only the final order up', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          predictedDemand: 100.12,
          rawPredictedDemand: 100.123456,
          explanation: { baseValue: 50, features: [] },
        }),
      }),
    );
    const dto = plainToInstance(CreatePredictionDto, {
      ...validDto,
      inventoryLevel: 100,
      safetyStock: 0.1,
    });
    const { prisma, inventoryService } = createPredictionServiceDeps(100, null);
    const result = await new PredictionsService(prisma, inventoryService).predict(dto);

    expect(result.predictedDemand).toBe(100.12);
    expect(result.recommendedOrderQuantity).toBe(1);
  });

  it('returns zero order when inventory exceeds raw demand plus safety stock', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          predictedDemand: 99.12,
          rawPredictedDemand: 99.123456,
          explanation: { baseValue: 50, features: [] },
        }),
      }),
    );
    const dto = plainToInstance(CreatePredictionDto, {
      ...validDto,
      inventoryLevel: 100,
      safetyStock: 0.1,
    });
    const { prisma, inventoryService } = createPredictionServiceDeps(100, null);
    const result = await new PredictionsService(prisma, inventoryService).predict(dto);

    expect(result.recommendedOrderQuantity).toBe(0);
  });

  it('rounds a positive fractional requirement up rather than down', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          predictedDemand: 100.2,
          rawPredictedDemand: 100.2,
          explanation: { baseValue: 50, features: [] },
        }),
      }),
    );
    const dto = plainToInstance(CreatePredictionDto, {
      ...validDto,
      inventoryLevel: 100,
      safetyStock: 0.25,
    });
    const { prisma, inventoryService } = createPredictionServiceDeps(100, null);
    const result = await new PredictionsService(prisma, inventoryService).predict(dto);

    expect(result.recommendedOrderQuantity).toBe(1);
  });

  it('labels a missing safety-stock value as a fallback', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          predictedDemand: 100,
          explanation: {
            baseValue: 50,
            features: [
              {
                feature: 'Inventory Level',
                featureValue: 50,
                shapValue: 50,
                effect: 'increases',
              },
            ],
          },
        }),
      }),
    );

    const dtoWithoutSafetyStock = plainToInstance(CreatePredictionDto, {
      ...validDto,
      safetyStock: undefined,
    });
    const { prisma, inventoryService } = createPredictionServiceDeps(50, null);
    const service = new PredictionsService(prisma, inventoryService);
    const result = await service.predict(dtoWithoutSafetyStock as CreatePredictionDto);

    expect(result.safetyStock).toBe(20);
    expect(result.safetyStockMethod).toBe('CONFIGURED_FALLBACK');
    expect(result.leadTimeAvailable).toBe(false);
  });

  it('uses authoritative database inventory rather than dto.inventoryLevel for calculation and ML payload', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        predictedDemand: 100,
        rawPredictedDemand: 100.2,
        explanation: { baseValue: 50, features: [] },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    // DTO sends inventoryLevel=50, while DB Inventory holds currentStock=80 and safetyStock=15
    const { prisma, inventoryService, createdRecords } = createPredictionServiceDeps(80, 15);
    const dtoWithoutSafety = plainToInstance(CreatePredictionDto, {
      ...validDto,
      inventoryLevel: 50,
      safetyStock: undefined,
    });

    const result = await new PredictionsService(prisma, inventoryService).predict(dtoWithoutSafety);

    // Phase 1 formula: ceil(max(0, 100.2 + 15 - 80)) = ceil(35.2) = 36
    expect(result.currentInventory).toBe(80);
    expect(result.safetyStock).toBe(15);
    expect(result.recommendedOrderQuantity).toBe(36);
    expect(result.predictionId).toBe('pred-test-1');

    const sentPayload = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(sentPayload.inventoryLevel).toBe(80);

    expect(createdRecords).toHaveLength(1);
    expect(createdRecords[0].currentInventory).toBe(80);
    expect(createdRecords[0].recommendedOrderQty).toBe(36);
    expect(createdRecords[0].inputSnapshot.inventoryLevel).toBe(80);
    expect(createdRecords[0].inputSnapshot.effectiveSafetyStock).toBe(15);
    expect(createdRecords[0].explanationSnapshot).toEqual({
      baseValue: 50,
      features: [],
    });
  });

  it('persists full validated SHAP explanationSnapshot and rejects malformed/non-finite explanations without saving', async () => {
    const sampleExplanation = {
      baseValue: 81.25,
      features: [
        { feature: 'Promotion', featureValue: 1, shapValue: 12.5, effect: 'increases' },
        { feature: 'Price', featureValue: 15.75, shapValue: -3.25, effect: 'decreases' },
      ],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          predictedDemand: 90.5,
          rawPredictedDemand: 90.5,
          explanation: sampleExplanation,
        }),
      }),
    );

    const validDeps = createPredictionServiceDeps(50, 20);
    await new PredictionsService(validDeps.prisma, validDeps.inventoryService).predict(validDto);
    expect(validDeps.createdRecords).toHaveLength(1);
    expect(validDeps.createdRecords[0].explanationSnapshot).toEqual(sampleExplanation);

    // Reject missing, non-finite, or duplicate-feature SHAP explanations before DB persistence
    for (const badExplanation of [
      null,
      { baseValue: Number.NaN, features: [] },
      {
        baseValue: 50,
        features: [{ feature: 'Price', featureValue: 10, shapValue: Number.POSITIVE_INFINITY, effect: 'increases' }],
      },
      {
        baseValue: 50,
        features: [
          { feature: 'Price', featureValue: 10, shapValue: 1, effect: 'increases' },
          { feature: 'Price', featureValue: 10, shapValue: 2, effect: 'increases' },
        ],
      },
    ]) {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            predictedDemand: 90,
            rawPredictedDemand: 90,
            explanation: badExplanation,
          }),
        }),
      );
      const badDeps = createPredictionServiceDeps(50, 20);
      await expect(
        new PredictionsService(badDeps.prisma, badDeps.inventoryService).predict(validDto),
      ).rejects.toThrow(/invalid SHAP explanation/i);
      expect(badDeps.createdRecords).toHaveLength(0);
    }
  });

  it('rejects missing, inactive, or category-mismatched products and stores before calling FastAPI', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const { prisma, inventoryService } = createPredictionServiceDeps(50, null);
    const service = new PredictionsService(prisma, inventoryService);

    prisma.product.findUnique.mockResolvedValueOnce(null);
    await expect(service.predict(validDto)).rejects.toThrow(HttpException);

    prisma.product.findUnique.mockResolvedValueOnce({
      id: 'P0001',
      category: 'Electronics',
      active: false,
    });
    await expect(service.predict(validDto)).rejects.toThrow(/unsupported or inactive/i);

    prisma.product.findUnique.mockResolvedValueOnce({
      id: 'P0001',
      category: 'Groceries',
      active: true,
    });
    await expect(service.predict(validDto)).rejects.toThrow(/does not match product/i);

    prisma.store.findUnique.mockResolvedValueOnce({
      id: 'S001',
      region: 'North',
      active: false,
    });
    await expect(service.predict(validDto)).rejects.toThrow(/unsupported or inactive/i);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects missing inventory without inventing quantities and does not call FastAPI', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const { prisma, inventoryService } = createPredictionServiceDeps(50, null);
    inventoryService.getPair.mockRejectedValueOnce(
      new NotFoundException('Inventory is not configured for product P0001 at store S001.'),
    );

    const service = new PredictionsService(prisma, inventoryService);
    await expect(service.predict(validDto)).rejects.toThrow(NotFoundException);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('executes FastAPI outside database transactions and aborts on database write failure', async () => {
    const callOrder: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () => {
        callOrder.push('fastapi');
        return {
          ok: true,
          json: async () => ({
            predictedDemand: 90,
            rawPredictedDemand: 90,
            explanation: { baseValue: 50, features: [] },
          }),
        };
      }),
    );

    const { prisma, inventoryService } = createPredictionServiceDeps(50, 20);
    prisma.$transaction.mockImplementationOnce(async () => {
      callOrder.push('db_transaction');
      throw new Error('DB connection lost');
    });

    const service = new PredictionsService(prisma, inventoryService);
    await expect(service.predict(validDto)).rejects.toThrow(ServiceUnavailableException);
    expect(callOrder).toEqual(['fastapi', 'db_transaction']);
  });

  it('resolves InventoryService and PrismaService inside PredictionsModule DI container', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, PredictionsModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();

    const service = moduleRef.get(PredictionsService);
    const inventoryService = moduleRef.get(InventoryService);
    expect(service).toBeInstanceOf(PredictionsService);
    expect(inventoryService).toBeInstanceOf(InventoryService);
    await moduleRef.close();
  });
});
