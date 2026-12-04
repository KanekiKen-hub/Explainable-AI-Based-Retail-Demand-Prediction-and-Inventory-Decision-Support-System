import { BadRequestException, NotFoundException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { PredictionHistoryService } from './prediction-history.service.js';
import { ListPredictionHistoryDto } from './dto/list-prediction-history.dto.js';

describe('PredictionHistoryService', () => {
  const sampleHistory = {
    id: 'hist-1',
    productId: 'P0001',
    storeId: 'S001',
    forecastDate: new Date('2023-08-31T00:00:00.000Z'),
    predictedDemand: '100.2500',
    rawPredictedDemand: '100.251234',
    currentInventory: 50,
    safetyStock: '20.00',
    safetyStockSource: 'USER_PROVIDED',
    recommendedOrderQty: 71,
    modelIdentifier: 'random_forest_demand_model.pkl',
    inputSnapshot: { storeId: 'S001', productId: 'P0001' },
    explanationSnapshot: {
      baseValue: 80.5,
      features: [
        { feature: 'Promotion', featureValue: 1, shapValue: 14.25, effect: 'increases' },
      ],
    },
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    product: { id: 'P0001', name: 'Smartphone Ultra 5G', category: 'Electronics' },
    store: { id: 'S001', name: 'Downtown Flagship Store', region: 'North' },
  };

  function createPrismaMock() {
    return {
      predictionHistory: {
        findMany: vi.fn().mockResolvedValue([sampleHistory]),
        count: vi.fn().mockResolvedValue(1),
        findUnique: vi.fn().mockResolvedValue(sampleHistory),
      },
      $transaction: vi.fn(async (ops: Promise<any>[]) => Promise.all(ops)),
    } as any;
  }

  it('lists and filters prediction history with numeric serialization', async () => {
    const prisma = createPrismaMock();
    const service = new PredictionHistoryService(prisma);

    const res = await service.list({
      productId: 'P0001',
      storeId: 'S001',
      from: '2023-08-01',
      to: '2023-08-31',
      page: 1,
      limit: 20,
    });

    expect(res.total).toBe(1);
    expect(res.items[0].predictedDemand).toBe(100.25);
    expect(res.items[0].rawPredictedDemand).toBe(100.251234);
    expect(res.items[0].safetyStock).toBe(20);
    expect(prisma.predictionHistory.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          productId: 'P0001',
          storeId: 'S001',
          forecastDate: {
            gte: new Date('2023-08-01T00:00:00.000Z'),
            lte: new Date('2023-08-31T23:59:59.999Z'),
          },
        },
      }),
    );
  });

  it('rejects invalid calendar dates and inverted date ranges', async () => {
    const prisma = createPrismaMock();
    const service = new PredictionHistoryService(prisma);

    await expect(
      service.list({ from: '2023-02-30', page: 1, limit: 20 }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.list({ from: '2023-09-01', to: '2023-08-01', page: 1, limit: 20 }),
    ).rejects.toThrow(BadRequestException);

    const invalidDto = plainToInstance(ListPredictionHistoryDto, {
      from: '2023-02-30',
    });
    expect((await validate(invalidDto)).some((e) => e.property === 'from')).toBe(
      true,
    );

    const validDto = plainToInstance(ListPredictionHistoryDto, {
      from: '2023-08-01',
      to: '2023-08-31',
      page: '2',
      limit: '10',
    });
    expect(await validate(validDto)).toEqual([]);
  });

  it('throws NotFoundException when history entry does not exist', async () => {
    const prisma = createPrismaMock();
    prisma.predictionHistory.findUnique.mockResolvedValueOnce(null);
    await expect(new PredictionHistoryService(prisma).get('missing-id')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('retrieves persisted SHAP explanation without invoking FastAPI and handles legacy null or invalid snapshots', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const prisma = createPrismaMock();
    const service = new PredictionHistoryService(prisma);

    // List omits raw JSONB snapshot blob while preserving hasExplanation flag
    const listRes = await service.list({ page: 1, limit: 20 });
    expect(listRes.items[0].hasExplanation).toBe(true);
    expect(listRes.items[0].explanationSnapshot).toBeUndefined();

    // Available snapshot
    const exp = await service.getExplanation('hist-1');
    expect(exp.predictionId).toBe('hist-1');
    expect(exp.explanationStatus).toBe('AVAILABLE');
    expect(exp.explanationAvailable).toBe(true);
    expect(exp.explanation).toEqual(sampleHistory.explanationSnapshot);

    // Legacy row without stored explanation (null)
    prisma.predictionHistory.findUnique.mockResolvedValueOnce({
      ...sampleHistory,
      id: 'hist-legacy',
      explanationSnapshot: null,
    });
    const legacy = await service.getExplanation('hist-legacy');
    expect(legacy.explanationStatus).toBe('NOT_AVAILABLE');
    expect(legacy.explanationAvailable).toBe(false);
    expect(legacy.explanation).toBeNull();

    // Corrupted explanation payload
    prisma.predictionHistory.findUnique.mockResolvedValueOnce({
      ...sampleHistory,
      id: 'hist-corrupt',
      explanationSnapshot: { baseValue: 'bad', features: [] },
    });
    const invalid = await service.getExplanation('hist-corrupt');
    expect(invalid.explanationStatus).toBe('UNAVAILABLE_INVALID');
    expect(invalid.explanationAvailable).toBe(false);
    expect(invalid.explanation).toBeNull();

    // Unknown ID -> 404
    prisma.predictionHistory.findUnique.mockResolvedValueOnce(null);
    await expect(service.getExplanation('missing-id')).rejects.toThrow(NotFoundException);

    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
