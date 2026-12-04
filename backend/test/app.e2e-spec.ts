import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.config.js';
import { PrismaService } from './../src/prisma/prisma.service.js';

describe('Retail Intelligence API & PostgreSQL Integration (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const testProductId = 'P9991';
  const testOtherProductId = 'P9992';
  const testStoreId = 'S991';
  const testSupplierId = 'SUP-E2E-1';
  const createdPredictionIds: string[] = [];
  const createdPoIds: string[] = [];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    if (prisma) {
      if (createdPoIds.length > 0) {
        await prisma.goodsReceiptItem.deleteMany({
          where: { goodsReceipt: { purchaseOrderId: { in: createdPoIds } } },
        });
        await prisma.goodsReceipt.deleteMany({
          where: { purchaseOrderId: { in: createdPoIds } },
        });
        await prisma.purchaseOrderItem.deleteMany({
          where: { purchaseOrderId: { in: createdPoIds } },
        });
        await prisma.purchaseOrder.deleteMany({
          where: { id: { in: createdPoIds } },
        });
      }
      await prisma.productSupplier.deleteMany({
        where: { supplierId: testSupplierId },
      });
      await prisma.supplier.deleteMany({ where: { id: testSupplierId } });
      if (createdPredictionIds.length > 0) {
        await prisma.predictionHistory.deleteMany({
          where: { id: { in: createdPredictionIds } },
        });
      }
      await prisma.inventory.deleteMany({
        where: {
          productId: { in: [testProductId, testOtherProductId] },
          storeId: testStoreId,
        },
      });
      await prisma.product.deleteMany({
        where: { id: { in: [testProductId, testOtherProductId] } },
      });
      await prisma.store.deleteMany({ where: { id: testStoreId } });
    }
    if (app) {
      await app.close();
    }
  });

  it('GET /api/health returns service status ok', async () => {
    const res = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(res.body.status).toBe('ok');
  });

  it('reads seeded products, stores, and inventory from PostgreSQL', async () => {
    const dbPredictionCount = await prisma.predictionHistory.count();
    const [productsRes, storesRes, inventoryRes, baselineStatsRes, baselineDemandRes, emptyDemandRes] = await Promise.all([
      request(app.getHttpServer()).get('/api/products').expect(200),
      request(app.getHttpServer()).get('/api/stores').expect(200),
      request(app.getHttpServer()).get('/api/inventory').expect(200),
      request(app.getHttpServer()).get('/api/stats').query({ range: '30d' }).expect(200),
      request(app.getHttpServer()).get('/api/analytics/demand').query({ range: '30d' }).expect(200),
      request(app.getHttpServer()).get('/api/analytics/demand').query({ range: '30d', storeId: 'S999-EMPTY' }).expect(200),
    ]);

    expect(baselineDemandRes.body.summary.totalPredictions).toBeLessThanOrEqual(dbPredictionCount);
    expect(emptyDemandRes.body.summary.totalPredictions).toBe(0);
    expect(emptyDemandRes.body.summary.avgPredictedDemand).toBeNull();
    expect(emptyDemandRes.body.trend).toEqual([]);

    expect(Array.isArray(productsRes.body)).toBe(true);
    expect(productsRes.body.length).toBeGreaterThanOrEqual(20);
    expect(Array.isArray(storesRes.body)).toBe(true);
    expect(storesRes.body.length).toBeGreaterThanOrEqual(5);
    expect(Array.isArray(inventoryRes.body)).toBe(true);
    expect(inventoryRes.body.length).toBeGreaterThanOrEqual(6);

    expect(baselineStatsRes.body.operational.activeProducts).toBeGreaterThanOrEqual(20);
    expect(baselineStatsRes.body.operational.activeStores).toBeGreaterThanOrEqual(5);
    expect(baselineStatsRes.body.operational.totalInventoryRecords).toBeGreaterThanOrEqual(6);
    expect(
      baselineStatsRes.body.inventoryOverview.some((row: any) => row.id === 'INV-001'),
    ).toBe(false);
    const p2Row = baselineStatsRes.body.inventoryOverview.find(
      (row: any) => row.productId === 'P0002' && row.storeId === 'S002',
    );
    expect(p2Row?.productName).toBe('Premium Wireless Earbuds');
  });

  it('returns 404 for unconfigured product-store inventory pairs', async () => {
    await request(app.getHttpServer())
      .get('/api/inventory/P0001/S002')
      .expect(404);
  });

  it('enforces product-store uniqueness constraint in PostgreSQL', async () => {
    await expect(
      prisma.inventory.create({
        data: {
          productId: 'P0001',
          storeId: 'S001',
          currentStock: 10,
        },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('performs Product CRUD, Store CRUD, and Inventory CRUD via HTTP against PostgreSQL', async () => {
    await request(app.getHttpServer())
      .post('/api/products')
      .send({
        id: testProductId,
        name: 'Integration Test SKU',
        category: 'Electronics',
        sku: 'SKU-P9991',
        unitPrice: 49.99,
        competitorPrice: 54.99,
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/products')
      .send({
        id: testOtherProductId,
        name: 'Unlinked Test SKU',
        category: 'Electronics',
        sku: 'SKU-P9992',
        unitPrice: 29.99,
      })
      .expect(201);

    await request(app.getHttpServer())
      .put(`/api/products/${testProductId}`)
      .send({ unitPrice: 44.99 })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/products/${testProductId}/active`)
      .send({ active: 'invalid' })
      .expect(400);

    const deactivatedProd = await request(app.getHttpServer())
      .patch(`/api/products/${testProductId}/active`)
      .send({ active: false })
      .expect(200);
    expect(deactivatedProd.body.active).toBe(false);

    // Re-activate testProductId for Phase 2.2 procurement E2E
    await request(app.getHttpServer())
      .patch(`/api/products/${testProductId}/active`)
      .send({ active: true })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/stores')
      .send({
        id: testStoreId,
        name: 'Integration Test Store',
        region: 'North',
        location: 'Test District',
      })
      .expect(201);

    await request(app.getHttpServer())
      .put(`/api/stores/${testStoreId}`)
      .send({ location: 'Updated District' })
      .expect(200);

    const deactivatedStore = await request(app.getHttpServer())
      .patch(`/api/stores/${testStoreId}/active`)
      .send({ active: false })
      .expect(200);
    expect(deactivatedStore.body.active).toBe(false);

    // Re-activate testStoreId for Phase 2.2 procurement E2E
    await request(app.getHttpServer())
      .patch(`/api/stores/${testStoreId}/active`)
      .send({ active: true })
      .expect(200);

    const createdInv = await request(app.getHttpServer())
      .put(`/api/inventory/${testProductId}/${testStoreId}`)
      .send({ currentStock: 75, reorderLevel: 20, safetyStock: 12 })
      .expect(200);
    expect(createdInv.body.currentStock).toBe(75);
    expect(createdInv.body.product.name).toBe('Integration Test SKU');
    expect(createdInv.body.store.name).toBe('Integration Test Store');

    const updatedInv = await request(app.getHttpServer())
      .put(`/api/inventory/${testProductId}/${testStoreId}`)
      .send({ currentStock: 10 })
      .expect(200);
    expect(updatedInv.body.currentStock).toBe(10);
  });

  it('persists prediction history and SHAP explanationSnapshot in PostgreSQL and retrieves without calling FastAPI', async () => {
    const representativeShap1 = {
      baseValue: 82.4,
      features: [
        { feature: 'Promotion', featureValue: 1, shapValue: 14.5, effect: 'increases' },
        { feature: 'Category_Electronics', featureValue: 1, shapValue: 6.2, effect: 'increases' },
        { feature: 'Price', featureValue: 15.75, shapValue: -2.85, effect: 'decreases' },
        { feature: 'Inventory Level', featureValue: 45, shapValue: 0, effect: 'no_change' },
      ],
    };
    const representativeShap2 = {
      baseValue: 80.0,
      features: [
        { feature: 'Promotion', featureValue: 0, shapValue: -10.5, effect: 'decreases' },
        { feature: 'Inventory Level', featureValue: 180, shapValue: 2.5, effect: 'increases' },
      ],
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          predictedDemand: 100.25,
          rawPredictedDemand: 100.25,
          explanation: representativeShap1,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          predictedDemand: 72.0,
          rawPredictedDemand: 72.0,
          explanation: representativeShap2,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          predictedDemand: 95.0,
          rawPredictedDemand: 95.0,
          explanation: null,
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const predRes = await request(app.getHttpServer())
      .post('/api/predictions')
      .send({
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
        inventoryLevel: 999,
        competitorPricing: 16.205,
        forecastDate: '2023-08-31',
        year: 2023,
        month: 8,
        dayOfWeek: 3,
      })
      .expect(200);

    const predId = predRes.body.predictionId;
    createdPredictionIds.push(predId);
    expect(predId).toBeTruthy();
    expect(predRes.body.currentInventory).toBe(45);
    expect(predRes.body.safetyStock).toBe(20);
    expect(predRes.body.recommendedOrderQuantity).toBe(76);

    // Second prediction with distinct SHAP explanation ensures isolation
    const predRes2 = await request(app.getHttpServer())
      .post('/api/predictions')
      .send({
        storeId: 'S002',
        productId: 'P0002',
        category: 'Electronics',
        region: 'South',
        price: 38.97,
        discount: 0,
        promotion: false,
        weatherCondition: 'Cloudy',
        seasonality: 'Autumn',
        festivalPeriod: false,
        inventoryLevel: 180,
        competitorPricing: 40.035,
        forecastDate: '2023-08-31',
        year: 2023,
        month: 8,
        dayOfWeek: 3,
      })
      .expect(200);
    const predId2 = predRes2.body.predictionId;
    createdPredictionIds.push(predId2);

    // Failed explanation payload returns 502 and does not create a prediction record
    const beforeFailedCount = await prisma.predictionHistory.count();
    await request(app.getHttpServer())
      .post('/api/predictions')
      .send({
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
        inventoryLevel: 45,
        competitorPricing: 16.205,
        forecastDate: '2023-08-31',
        year: 2023,
        month: 8,
        dayOfWeek: 3,
      })
      .expect(502);
    expect(await prisma.predictionHistory.count()).toBe(beforeFailedCount);

    // Retrieve stored explanations via historical API without calling FastAPI again
    const callsAfterPredictions = fetchMock.mock.calls.length;
    expect(callsAfterPredictions).toBe(3);

    const exp1Res = await request(app.getHttpServer())
      .get(`/api/predictions/history/${predId}/explanation`)
      .expect(200);
    expect(exp1Res.body.predictionId).toBe(predId);
    expect(exp1Res.body.explanationStatus).toBe('AVAILABLE');
    expect(exp1Res.body.explanationAvailable).toBe(true);
    expect(exp1Res.body.explanation).toEqual(representativeShap1);

    const exp2Res = await request(app.getHttpServer())
      .get(`/api/predictions/history/${predId2}/explanation`)
      .expect(200);
    expect(exp2Res.body.predictionId).toBe(predId2);
    expect(exp2Res.body.explanation).toEqual(representativeShap2);
    expect(fetchMock.mock.calls.length).toBe(callsAfterPredictions);

    // Legacy prediction record without stored explanation returns NOT_AVAILABLE safely
    const legacyPred = await prisma.predictionHistory.create({
      data: {
        productId: 'P0001',
        storeId: 'S001',
        forecastDate: new Date('2023-08-31T00:00:00.000Z'),
        predictedDemand: 90,
        rawPredictedDemand: 90,
        currentInventory: 45,
        safetyStock: 20,
        safetyStockSource: 'CONFIGURED_FALLBACK',
        recommendedOrderQty: 65,
        modelIdentifier: 'random_forest_demand_model.pkl',
        inputSnapshot: { storeId: 'S001', productId: 'P0001' },
      },
    });
    createdPredictionIds.push(legacyPred.id);

    const legacyExpRes = await request(app.getHttpServer())
      .get(`/api/predictions/history/${legacyPred.id}/explanation`)
      .expect(200);
    expect(legacyExpRes.body.explanationStatus).toBe('NOT_AVAILABLE');
    expect(legacyExpRes.body.explanationAvailable).toBe(false);
    expect(legacyExpRes.body.explanation).toBeNull();

    // Unknown prediction ID -> 404
    await request(app.getHttpServer())
      .get('/api/predictions/history/missing-pred-id/explanation')
      .expect(404);

    const historyList = await request(app.getHttpServer())
      .get('/api/predictions/history')
      .query({
        productId: 'P0001',
        storeId: 'S001',
        from: '2023-08-01',
        to: '2023-08-31',
      })
      .expect(200);

    const listMatch = historyList.body.items.find((item: any) => item.id === predId);
    expect(listMatch).toBeTruthy();
    expect(listMatch.hasExplanation).toBe(true);
    expect(listMatch.explanationSnapshot).toBeUndefined();

    const singleHistory = await request(app.getHttpServer())
      .get(`/api/predictions/history/${predId}`)
      .expect(200);
    expect(singleHistory.body.currentInventory).toBe(45);
    expect(singleHistory.body.inputSnapshot.inventoryLevel).toBe(45);
    expect(singleHistory.body.hasExplanation).toBe(true);
    expect(singleHistory.body.explanationSnapshot).toEqual(representativeShap1);

    await request(app.getHttpServer())
      .get('/api/predictions/history')
      .query({ from: '2023-02-30' })
      .expect(400);
  });

  it('executes Supplier CRUD, Product-Supplier linkage, Prediction-to-PO, Lifecycle, and Atomic Goods Receipt against PostgreSQL', async () => {
    // 1. Create Supplier and link only testProductId (NOT testOtherProductId)
    const supRes = await request(app.getHttpServer())
      .post('/api/suppliers')
      .send({
        id: testSupplierId,
        name: 'E2E Supply Partner',
        contactPerson: 'Alice',
        email: 'alice@e2esupply.example',
        leadTimeDays: 5,
      })
      .expect(201);
    expect(supRes.body.id).toBe(testSupplierId);

    await request(app.getHttpServer())
      .put(`/api/suppliers/${testSupplierId}/products/${testProductId}`)
      .send({ supplierSku: 'SUP-9991', unitPrice: 25, leadTimeDays: 4 })
      .expect(200);

    const byProdRes = await request(app.getHttpServer())
      .get(`/api/suppliers/by-product/${testProductId}`)
      .expect(200);
    expect(byProdRes.body.some((s: any) => s.supplierId === testSupplierId)).toBe(true);

    // 2. Reject invalid supplier/product combination
    await request(app.getHttpServer())
      .post('/api/purchase-orders')
      .send({
        supplierId: testSupplierId,
        storeId: testStoreId,
        items: [{ productId: testOtherProductId, orderedQuantity: 10 }],
      })
      .expect(400);

    // 3. Create isolated prediction record for testProductId @ testStoreId
    const isolatedPred = await prisma.predictionHistory.create({
      data: {
        productId: testProductId,
        storeId: testStoreId,
        forecastDate: new Date('2023-08-31T00:00:00.000Z'),
        predictedDemand: 66,
        rawPredictedDemand: 66,
        currentInventory: 10,
        safetyStock: 20,
        safetyStockSource: 'CONFIGURED_FALLBACK',
        recommendedOrderQty: 76,
        modelIdentifier: 'random_forest_demand_model.pkl',
        inputSnapshot: { productId: testProductId, storeId: testStoreId, inventoryLevel: 10 },
      },
    });
    createdPredictionIds.push(isolatedPred.id);

    // 4. Create prediction-linked PO with manual quantity adjustment (90 vs recommended 76)
    const poRes = await request(app.getHttpServer())
      .post('/api/purchase-orders')
      .send({
        supplierId: testSupplierId,
        storeId: testStoreId,
        predictionId: isolatedPred.id,
        items: [{ productId: testProductId, orderedQuantity: 90 }],
      })
      .expect(201);
    const poId = poRes.body.id;
    createdPoIds.push(poId);
    expect(poRes.body.status).toBe('DRAFT');
    expect(poRes.body.predictionId).toBe(isolatedPred.id);
    expect(poRes.body.predictionSnapshot.recommendedOrderQty).toBe(76);
    expect(poRes.body.items[0].recommendedQuantity).toBe(76);
    expect(poRes.body.items[0].orderedQuantity).toBe(90);
    expect(poRes.body.totalAmount).toBe(2250);

    // 5. Invalid transition DRAFT -> ORDERED and receipt on DRAFT blocked
    await request(app.getHttpServer())
      .post(`/api/purchase-orders/${poId}/order`)
      .expect(409);
    await request(app.getHttpServer())
      .post(`/api/purchase-orders/${poId}/receipts`)
      .send({ items: [{ productId: testProductId, quantityReceived: 10 }] })
      .expect(409);

    // 6. Valid transitions DRAFT -> APPROVED -> ORDERED (ORDERED -> CANCELLED blocked)
    await request(app.getHttpServer())
      .post(`/api/purchase-orders/${poId}/approve`)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/purchase-orders/${poId}/order`)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/purchase-orders/${poId}/cancel`)
      .expect(409);

    // 7. Partial receipt (+40 -> stock 10 -> 50, status PARTIALLY_RECEIVED)
    const partialRes = await request(app.getHttpServer())
      .post(`/api/purchase-orders/${poId}/receipts`)
      .send({
        idempotencyKey: 'e2e-rcpt-1',
        items: [{ productId: testProductId, quantityReceived: 40 }],
      })
      .expect(201);
    expect(partialRes.body.purchaseOrder.status).toBe('PARTIALLY_RECEIVED');
    expect(partialRes.body.receipt.items[0].previousStock).toBe(10);
    expect(partialRes.body.receipt.items[0].newStock).toBe(50);

    // 8. Duplicate receipt prevention (same idempotencyKey -> 409, stock stays 50)
    await request(app.getHttpServer())
      .post(`/api/purchase-orders/${poId}/receipts`)
      .send({
        idempotencyKey: 'e2e-rcpt-1',
        items: [{ productId: testProductId, quantityReceived: 40 }],
      })
      .expect(409);

    // 9. Over-receipt rollback (51 > 50 outstanding -> 400, stock stays 50)
    await request(app.getHttpServer())
      .post(`/api/purchase-orders/${poId}/receipts`)
      .send({
        idempotencyKey: 'e2e-rcpt-over',
        items: [{ productId: testProductId, quantityReceived: 51 }],
      })
      .expect(400);

    const invAfterBlocked = await request(app.getHttpServer())
      .get(`/api/inventory/${testProductId}/${testStoreId}`)
      .expect(200);
    expect(invAfterBlocked.body.currentStock).toBe(50);

    // 10. Final full receipt (+50 -> stock 50 -> 100, status RECEIVED)
    const fullRes = await request(app.getHttpServer())
      .post(`/api/purchase-orders/${poId}/receipts`)
      .send({
        idempotencyKey: 'e2e-rcpt-2',
        items: [{ productId: testProductId, quantityReceived: 50 }],
      })
      .expect(201);
    expect(fullRes.body.purchaseOrder.status).toBe('RECEIVED');
    expect(fullRes.body.receipt.items[0].newStock).toBe(100);

    // 11. Cancelled PO restriction on separate draft PO (requires predictionId)
    const cancelPoRes = await request(app.getHttpServer())
      .post('/api/purchase-orders')
      .send({
        supplierId: testSupplierId,
        storeId: testStoreId,
        predictionId: isolatedPred.id,
        items: [{ productId: testProductId, orderedQuantity: 5 }],
      })
      .expect(201);
    createdPoIds.push(cancelPoRes.body.id);

    await request(app.getHttpServer())
      .post(`/api/purchase-orders/${cancelPoRes.body.id}/cancel`)
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/purchase-orders/${cancelPoRes.body.id}/receipts`)
      .send({ items: [{ productId: testProductId, quantityReceived: 1 }] })
      .expect(409);

    // 12. Verify M-02: Missing, blank, nonexistent, and mismatched predictionId rejected
    await request(app.getHttpServer())
      .post('/api/purchase-orders')
      .send({
        supplierId: testSupplierId,
        storeId: testStoreId,
        items: [{ productId: testProductId, orderedQuantity: 5 }],
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/purchase-orders')
      .send({
        supplierId: testSupplierId,
        storeId: testStoreId,
        predictionId: '   ',
        items: [{ productId: testProductId, orderedQuantity: 5 }],
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/purchase-orders')
      .send({
        supplierId: testSupplierId,
        storeId: testStoreId,
        predictionId: 'nonexistent-pred-id',
        items: [{ productId: testProductId, orderedQuantity: 5 }],
      })
      .expect(404);

    await request(app.getHttpServer())
      .post('/api/purchase-orders')
      .send({
        supplierId: testSupplierId,
        storeId: 'S001',
        predictionId: isolatedPred.id,
        items: [{ productId: testProductId, orderedQuantity: 5 }],
      })
      .expect(400);

    // 13. Verify M-01: Clear optional supplier fields while keeping omitted fields unchanged
    const clearedSupplierRes = await request(app.getHttpServer())
      .put(`/api/suppliers/${testSupplierId}`)
      .send({
        contactPerson: '',
        email: '',
        leadTimeDays: null,
      })
      .expect(200);
    expect(clearedSupplierRes.body.name).toBe('E2E Supply Partner');
    expect(clearedSupplierRes.body.contactPerson).toBeNull();
    expect(clearedSupplierRes.body.email).toBeNull();
    expect(clearedSupplierRes.body.leadTimeDays).toBeNull();

    // 14. Verify H-02: CORS preflight allows PATCH on supplier, PO status, product, and store routes
    for (const path of [
      `/api/suppliers/${testSupplierId}/active`,
      `/api/purchase-orders/${poId}/status`,
      '/api/products/P0001/active',
      '/api/stores/S001/active',
    ]) {
      const preflight = await request(app.getHttpServer())
        .options(path)
        .set('Origin', 'http://localhost:5173')
        .set('Access-Control-Request-Method', 'PATCH')
        .set('Access-Control-Request-Headers', 'Content-Type');
      expect([200, 204]).toContain(preflight.status);
      expect(preflight.headers['access-control-allow-origin']).toBe('http://localhost:5173');
      expect(preflight.headers['access-control-allow-methods']).toContain('PATCH');
    }

    // 15. Verify H-01: Concurrency safety against PostgreSQL with Promise.all
    const concPoRes = await request(app.getHttpServer())
      .post('/api/purchase-orders')
      .send({
        supplierId: testSupplierId,
        storeId: testStoreId,
        predictionId: isolatedPred.id,
        items: [{ productId: testProductId, orderedQuantity: 50 }],
      })
      .expect(201);
    const concPoId = concPoRes.body.id;
    createdPoIds.push(concPoId);

    await request(app.getHttpServer())
      .post(`/api/purchase-orders/${concPoId}/approve`)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/purchase-orders/${concPoId}/order`)
      .expect(200);

    // 15a. Concurrent over-receipt race (35 + 35 > 50 ordered): only one commits, zero over-receipt
    const [raceA, raceB] = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/purchase-orders/${concPoId}/receipts`)
        .send({
          idempotencyKey: 'conc-over-a',
          items: [{ productId: testProductId, quantityReceived: 35 }],
        }),
      request(app.getHttpServer())
        .post(`/api/purchase-orders/${concPoId}/receipts`)
        .send({
          idempotencyKey: 'conc-over-b',
          items: [{ productId: testProductId, quantityReceived: 35 }],
        }),
    ]);

    const overStatuses = [raceA.status, raceB.status].sort((a, b) => a - b);
    expect(overStatuses).toEqual([201, 400]);

    const invAfterRace = await request(app.getHttpServer())
      .get(`/api/inventory/${testProductId}/${testStoreId}`)
      .expect(200);
    expect(invAfterRace.body.currentStock).toBe(135);

    const poAfterRace = await request(app.getHttpServer())
      .get(`/api/purchase-orders/${concPoId}`)
      .expect(200);
    expect(poAfterRace.body.status).toBe('PARTIALLY_RECEIVED');
    expect(poAfterRace.body.items[0].receivedQuantity).toBe(35);
    expect(poAfterRace.body.receipts).toHaveLength(1);

    // 15b. Concurrent duplicate idempotencyKey race (10 + 10 with same key): stock increments once
    const [dupA, dupB] = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/purchase-orders/${concPoId}/receipts`)
        .send({
          idempotencyKey: 'conc-dup-key',
          items: [{ productId: testProductId, quantityReceived: 10 }],
        }),
      request(app.getHttpServer())
        .post(`/api/purchase-orders/${concPoId}/receipts`)
        .send({
          idempotencyKey: 'conc-dup-key',
          items: [{ productId: testProductId, quantityReceived: 10 }],
        }),
    ]);

    const dupStatuses = [dupA.status, dupB.status].sort((a, b) => a - b);
    expect(dupStatuses).toEqual([201, 409]);

    const invAfterDup = await request(app.getHttpServer())
      .get(`/api/inventory/${testProductId}/${testStoreId}`)
      .expect(200);
    expect(invAfterDup.body.currentStock).toBe(145);

    // 15c. Concurrent valid split receipts (3 + 2 = remaining 5): both serialize without lost update
    const [splitA, splitB] = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/purchase-orders/${concPoId}/receipts`)
        .send({
          idempotencyKey: 'conc-split-a',
          items: [{ productId: testProductId, quantityReceived: 3 }],
        }),
      request(app.getHttpServer())
        .post(`/api/purchase-orders/${concPoId}/receipts`)
        .send({
          idempotencyKey: 'conc-split-b',
          items: [{ productId: testProductId, quantityReceived: 2 }],
        }),
    ]);

    expect([splitA.status, splitB.status]).toEqual([201, 201]);

    const finalPo = await request(app.getHttpServer())
      .get(`/api/purchase-orders/${concPoId}`)
      .expect(200);
    expect(finalPo.body.status).toBe('RECEIVED');
    expect(finalPo.body.items[0].receivedQuantity).toBe(50);
    expect(finalPo.body.receipts).toHaveLength(4);

    // Verify stock equals exact sum of successful receipts (100 + 35 + 10 + 3 + 2 = 150)
    const finalInv = await request(app.getHttpServer())
      .get(`/api/inventory/${testProductId}/${testStoreId}`)
      .expect(200);
    expect(finalInv.body.currentStock).toBe(150);

    // 16. Verify live Phase 2.3.1 Dashboard Stats against PostgreSQL
    await request(app.getHttpServer())
      .put(`/api/inventory/${testOtherProductId}/${testStoreId}`)
      .send({ currentStock: 0 })
      .expect(200);

    const openPoPartialRes = await request(app.getHttpServer())
      .post('/api/purchase-orders')
      .send({
        supplierId: testSupplierId,
        storeId: testStoreId,
        predictionId: isolatedPred.id,
        items: [{ productId: testProductId, orderedQuantity: 25 }],
      })
      .expect(201);
    createdPoIds.push(openPoPartialRes.body.id);

    await request(app.getHttpServer())
      .post(`/api/purchase-orders/${openPoPartialRes.body.id}/approve`)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/purchase-orders/${openPoPartialRes.body.id}/order`)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/purchase-orders/${openPoPartialRes.body.id}/receipts`)
      .send({
        idempotencyKey: 'stats-partial-1',
        items: [{ productId: testProductId, quantityReceived: 10 }],
      })
      .expect(201);

    const draftPoRes = await request(app.getHttpServer())
      .post('/api/purchase-orders')
      .send({
        supplierId: testSupplierId,
        storeId: testStoreId,
        predictionId: isolatedPred.id,
        items: [{ productId: testProductId, orderedQuantity: 12 }],
      })
      .expect(201);
    createdPoIds.push(draftPoRes.body.id);

    const liveStatsRes = await request(app.getHttpServer())
      .get('/api/stats')
      .query({ range: '30d' })
      .expect(200);

    expect(liveStatsRes.body.operational.openPurchaseOrders).toBe(2);
    expect(liveStatsRes.body.operational.incomingPurchaseOrders).toBe(1);
    expect(liveStatsRes.body.operational.totalOutstandingOrderUnits).toBe(15);
    expect(liveStatsRes.body.inventorySummary.zeroStockCount).toBeGreaterThanOrEqual(1);
    expect(liveStatsRes.body.forecasts.totalPredictions).toBeGreaterThanOrEqual(1);
    expect(liveStatsRes.body.forecasts.demandByCategory.some((c: any) => c.category === 'Electronics')).toBe(true);

    const liveInvRow = liveStatsRes.body.inventoryOverview.find(
      (row: any) => row.productId === testProductId && row.storeId === testStoreId,
    );
    expect(liveInvRow?.currentStock).toBe(160);
    expect(liveInvRow?.incomingOrderQty).toBe(15);

    const zeroInvRow = liveStatsRes.body.inventoryOverview.find(
      (row: any) => row.productId === testOtherProductId && row.storeId === testStoreId,
    );
    expect(zeroInvRow?.status).toBe('OUT_OF_STOCK');

    await request(app.getHttpServer())
      .get('/api/stats')
      .query({ range: 'invalid' })
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/stats')
      .query({ from: '2026-02-30' })
      .expect(400);

    // 17. Verify Phase 2.3.3 Unified Inventory Intelligence against PostgreSQL
    // Create a second eligible APPROVED PO (+20) plus a higher-demand forecast to test
    // multiple PO aggregation (15 + 20 = 35), remaining replenishment, and sorting.
    const secondApprovedPoRes = await request(app.getHttpServer())
      .post('/api/purchase-orders')
      .send({
        supplierId: testSupplierId,
        storeId: testStoreId,
        predictionId: isolatedPred.id,
        items: [{ productId: testProductId, orderedQuantity: 20 }],
      })
      .expect(201);
    createdPoIds.push(secondApprovedPoRes.body.id);

    await request(app.getHttpServer())
      .post(`/api/purchase-orders/${secondApprovedPoRes.body.id}/approve`)
      .expect(200);

    const intelHighPred = await prisma.predictionHistory.create({
      data: {
        productId: testProductId,
        storeId: testStoreId,
        forecastDate: new Date('2023-09-01T00:00:00.000Z'),
        predictedDemand: 250,
        rawPredictedDemand: 250,
        currentInventory: 160,
        safetyStock: 12,
        safetyStockSource: 'USER_PROVIDED',
        recommendedOrderQty: 102,
        modelIdentifier: 'random_forest_demand_model.pkl',
        inputSnapshot: { storeId: testStoreId, productId: testProductId },
        explanationSnapshot: {
          baseValue: 200,
          features: [{ feature: 'Promotion', featureValue: 1, shapValue: 50, effect: 'increases' }],
        },
      },
    });
    createdPredictionIds.push(intelHighPred.id);

    const intelRes = await request(app.getHttpServer())
      .get('/api/inventory/intelligence')
      .query({ storeId: testStoreId, sortBy: 'highest_replenishment' })
      .expect(200);

    expect(intelRes.body.totalCount).toBe(2);
    expect(intelRes.body.summary.totalUnitsInStock).toBe(160);
    expect(intelRes.body.summary.outOfStockCount).toBe(1);
    expect(intelRes.body.summary.totalOutstandingIncomingUnits).toBe(35);

    const testProdIntel = intelRes.body.items[0];
    expect(testProdIntel.productId).toBe(testProductId);
    expect(testProdIntel.currentStock).toBe(160);
    expect(testProdIntel.incomingOrderQty).toBe(35);
    expect(testProdIntel.incomingPurchaseOrders).toHaveLength(2);
    expect(testProdIntel.originalRecommendedOrderQty).toBe(102);
    // effectiveAvailable = 160 + 35 = 195; remaining = ceil(max(0, 250 + 12 - 195)) = 67
    expect(testProdIntel.effectiveAvailableStock).toBe(195);
    expect(testProdIntel.remainingReplenishment).toBe(67);
    expect(testProdIntel.status).toBe('REPLENISHMENT_REQUIRED');
    expect(testProdIntel.latestPredictionId).toBe(intelHighPred.id);
    expect(testProdIntel.hasExplanation).toBe(true);

    const zeroStockIntel = intelRes.body.items[1];
    expect(zeroStockIntel.productId).toBe(testOtherProductId);
    expect(zeroStockIntel.currentStock).toBe(0);
    expect(zeroStockIntel.predictedDemand).toBeNull();
    expect(zeroStockIntel.remainingReplenishment).toBeNull();
    expect(zeroStockIntel.status).toBe('OUT_OF_STOCK');

    // Filter verification
    const filteredIntel = await request(app.getHttpServer())
      .get('/api/inventory/intelligence')
      .query({ storeId: testStoreId, needsReplenishment: 'true', hasForecast: 'true' })
      .expect(200);
    expect(filteredIntel.body.filteredCount).toBe(1);
    expect(filteredIntel.body.items[0].productId).toBe(testProductId);

    // Invalid query enum -> 400
    await request(app.getHttpServer())
      .get('/api/inventory/intelligence')
      .query({ status: 'INVALID_STATUS' })
      .expect(400);

    // 18. Verify Phase 2.3.4 Live Business Analytics & Global Model Explainability
    const [
      demandAnalyticsRes,
      inventoryAnalyticsRes,
      procurementAnalyticsRes,
      globalExplainRes,
      forecastPerfRes,
    ] = await Promise.all([
      request(app.getHttpServer())
        .get('/api/analytics/demand')
        .query({ storeId: testStoreId, granularity: 'day', range: '30d' })
        .expect(200),
      request(app.getHttpServer())
        .get('/api/analytics/inventory')
        .query({ storeId: testStoreId })
        .expect(200),
      request(app.getHttpServer())
        .get('/api/analytics/procurement')
        .query({ storeId: testStoreId, range: '30d' })
        .expect(200),
      request(app.getHttpServer())
        .get('/api/analytics/explainability/global')
        .expect(200),
      request(app.getHttpServer())
        .get('/api/analytics/forecast-performance')
        .expect(200),
    ]);

    expect(demandAnalyticsRes.body.summary.totalPredictions).toBe(2);
    expect(demandAnalyticsRes.body.summary.uniqueProducts).toBe(1);
    expect(demandAnalyticsRes.body.summary.avgPredictedDemand).toBe(158);
    expect(demandAnalyticsRes.body.byCategory[0].category).toBe('Electronics');
    expect(demandAnalyticsRes.body.byProduct[0].productId).toBe(testProductId);
    expect(demandAnalyticsRes.body.historicalComparisons).toHaveLength(1);
    expect(demandAnalyticsRes.body.historicalComparisons[0].snapshotCount).toBe(2);
    expect(demandAnalyticsRes.body.historicalComparisons[0].demandDeltaFromPrevious).toBe(184);

    expect(inventoryAnalyticsRes.body.valuationAvailable).toBe(false);
    expect(inventoryAnalyticsRes.body.summary.totalUnitsInStock).toBe(160);
    expect(inventoryAnalyticsRes.body.summary.totalOutstandingIncomingUnits).toBe(35);
    expect(inventoryAnalyticsRes.body.byCategory).toHaveLength(1);
    expect(inventoryAnalyticsRes.body.byCategory[0].category).toBe('Electronics');
    expect(inventoryAnalyticsRes.body.byStore).toHaveLength(1);
    expect(inventoryAnalyticsRes.body.byStore[0].storeId).toBe(testStoreId);

    expect(procurementAnalyticsRes.body.summary.totalOrders).toBeGreaterThanOrEqual(5);
    expect(procurementAnalyticsRes.body.summary.totalOutstandingIncomingUnits).toBe(35);
    expect(procurementAnalyticsRes.body.summary.comparedItemCount).toBeGreaterThanOrEqual(1);
    expect(procurementAnalyticsRes.body.varianceItems).toHaveLength(
      procurementAnalyticsRes.body.summary.comparedItemCount,
    );
    for (const vItem of procurementAnalyticsRes.body.varianceItems) {
      expect(vItem.variance).toBe(vItem.orderedQuantity - vItem.recommendedQuantity);
    }

    expect(globalExplainRes.body.available).toBe(true);
    expect(globalExplainRes.body.verified).toBe(true);
    expect(globalExplainRes.body.features).toHaveLength(54);
    expect(globalExplainRes.body.features[0].rank).toBe(1);
    expect(globalExplainRes.body.features[0].feature).toBe('Category_Groceries');
    expect(globalExplainRes.body.methodology.selectedRowCount).toBe(300);
    expect(globalExplainRes.body.methodology.testRowCount).toBe(15200);
    expect(globalExplainRes.body.methodology.notCausal).toBe(true);

    expect(forecastPerfRes.body.actualObservationsAvailable).toBe(false);
    expect(forecastPerfRes.body.matchedObservationCount).toBe(0);
    expect(forecastPerfRes.body.liveOperationalMetrics).toBeNull();
    expect(forecastPerfRes.body.phase1Benchmark.available).toBe(true);
    expect(
      forecastPerfRes.body.phase1Benchmark.models.some(
        (m: any) => m.model === 'Random Forest' && m.isActiveModel === true,
      ),
    ).toBe(true);

    // Invalid analytics filter checks -> 400
    await request(app.getHttpServer())
      .get('/api/analytics/demand')
      .query({ range: 'bad' })
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/analytics/procurement')
      .query({ from: '2026-02-30' })
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/analytics/demand')
      .query({ granularity: 'hour' })
      .expect(400);

    // 19. Verify Phase 2.3.6 F-01 Cross-Module Consistency (Dashboard /api/stats === Inventory Intelligence)
    const receiptsFilterRes = await request(app.getHttpServer())
      .get('/api/goods-receipts')
      .query({ purchaseOrderId: poId })
      .expect(200);
    expect(Array.isArray(receiptsFilterRes.body)).toBe(true);
    expect(receiptsFilterRes.body.every((r: any) => r.purchaseOrderId === poId)).toBe(true);

    await request(app.getHttpServer())
      .put(`/api/inventory/${testOtherProductId}/${testStoreId}`)
      .send({ currentStock: 30, reorderLevel: 10, safetyStock: 20 })
      .expect(200);

    await request(app.getHttpServer())
      .put(`/api/suppliers/${testSupplierId}/products/${testOtherProductId}`)
      .send({ supplierSku: 'SUP-SKU-P9992', unitPrice: 120, leadTimeDays: 3, active: true })
      .expect(200);

    const f01Pred = await prisma.predictionHistory.create({
      data: {
        productId: testOtherProductId,
        storeId: testStoreId,
        forecastDate: new Date('2023-09-01T00:00:00.000Z'),
        predictedDemand: 100,
        rawPredictedDemand: 100,
        currentInventory: 30,
        safetyStock: 20,
        safetyStockSource: 'USER_PROVIDED',
        recommendedOrderQty: 90,
        modelIdentifier: 'random_forest_demand_model.pkl',
        inputSnapshot: { storeId: testStoreId, productId: testOtherProductId },
        explanationSnapshot: {
          baseValue: 80,
          features: [{ feature: 'Promotion', featureValue: 1, shapValue: 20, effect: 'increases' }],
        },
      },
    });
    createdPredictionIds.push(f01Pred.id);

    // Scenario A: DRAFT (40) & CANCELLED (40) POs must NOT count toward incoming stock
    const f01DraftPo = await request(app.getHttpServer())
      .post('/api/purchase-orders')
      .send({
        supplierId: testSupplierId,
        storeId: testStoreId,
        predictionId: f01Pred.id,
        items: [{ productId: testOtherProductId, orderedQuantity: 40 }],
      })
      .expect(201);
    createdPoIds.push(f01DraftPo.body.id);

    const f01CancelPo = await request(app.getHttpServer())
      .post('/api/purchase-orders')
      .send({
        supplierId: testSupplierId,
        storeId: testStoreId,
        predictionId: f01Pred.id,
        items: [{ productId: testOtherProductId, orderedQuantity: 40 }],
      })
      .expect(201);
    createdPoIds.push(f01CancelPo.body.id);
    await request(app.getHttpServer())
      .post(`/api/purchase-orders/${f01CancelPo.body.id}/cancel`)
      .expect(200);

    const [statsA, intelA] = await Promise.all([
      request(app.getHttpServer()).get('/api/stats').query({ range: 'all' }).expect(200),
      request(app.getHttpServer())
        .get('/api/inventory/intelligence')
        .query({ storeId: testStoreId, productId: testOtherProductId })
        .expect(200),
    ]);
    const statsRowA = statsA.body.inventoryOverview.find(
      (r: any) => r.productId === testOtherProductId && r.storeId === testStoreId,
    );
    const intelRowA = intelA.body.items[0];
    expect(statsRowA).toMatchObject({
      currentStock: 30,
      incomingOrderQty: 0,
      effectiveAvailableStock: 30,
      originalRecommendedOrderQty: 90,
      remainingReplenishment: 90,
      status: 'REPLENISHMENT_REQUIRED',
    });
    expect(statsRowA.status).toBe(intelRowA.status);
    expect(statsRowA.remainingReplenishment).toBe(intelRowA.remainingReplenishment);

    // Scenario B: Partially covered — ORDERED 60, receive 10 => 50 incoming => remaining 40
    const f01PartialPo = await request(app.getHttpServer())
      .post('/api/purchase-orders')
      .send({
        supplierId: testSupplierId,
        storeId: testStoreId,
        predictionId: f01Pred.id,
        items: [{ productId: testOtherProductId, orderedQuantity: 60 }],
      })
      .expect(201);
    createdPoIds.push(f01PartialPo.body.id);
    await request(app.getHttpServer()).post(`/api/purchase-orders/${f01PartialPo.body.id}/approve`).expect(200);
    await request(app.getHttpServer()).post(`/api/purchase-orders/${f01PartialPo.body.id}/order`).expect(200);
    await request(app.getHttpServer())
      .post(`/api/purchase-orders/${f01PartialPo.body.id}/receipts`)
      .send({
        idempotencyKey: 'f01-partial-1',
        items: [{ productId: testOtherProductId, quantityReceived: 10 }],
      })
      .expect(201);
    // Reset currentStock back to 30 cleanly to match exact Scenario B baseline while keeping 50 incoming
    await request(app.getHttpServer())
      .put(`/api/inventory/${testOtherProductId}/${testStoreId}`)
      .send({ currentStock: 30, reorderLevel: 10, safetyStock: 20 })
      .expect(200);

    const [statsB, intelB] = await Promise.all([
      request(app.getHttpServer()).get('/api/stats').query({ range: 'all' }).expect(200),
      request(app.getHttpServer())
        .get('/api/inventory/intelligence')
        .query({ storeId: testStoreId, productId: testOtherProductId })
        .expect(200),
    ]);
    const statsRowB = statsB.body.inventoryOverview.find(
      (r: any) => r.productId === testOtherProductId && r.storeId === testStoreId,
    );
    const intelRowB = intelB.body.items[0];
    expect(statsRowB).toMatchObject({
      currentStock: 30,
      incomingOrderQty: 50,
      effectiveAvailableStock: 80,
      originalRecommendedOrderQty: 90,
      remainingReplenishment: 40,
      status: 'REPLENISHMENT_REQUIRED',
    });
    expect(statsRowB.status).toBe(intelRowB.status);
    expect(statsRowB.remainingReplenishment).toBe(intelRowB.remainingReplenishment);

    // Scenario C: Fully covered — add APPROVED 50 => total incoming 100 => remaining 0, INCOMING_STOCK
    const f01CoverPo = await request(app.getHttpServer())
      .post('/api/purchase-orders')
      .send({
        supplierId: testSupplierId,
        storeId: testStoreId,
        predictionId: f01Pred.id,
        items: [{ productId: testOtherProductId, orderedQuantity: 50 }],
      })
      .expect(201);
    createdPoIds.push(f01CoverPo.body.id);
    await request(app.getHttpServer()).post(`/api/purchase-orders/${f01CoverPo.body.id}/approve`).expect(200);

    const [statsC, intelC] = await Promise.all([
      request(app.getHttpServer()).get('/api/stats').query({ range: 'all' }).expect(200),
      request(app.getHttpServer())
        .get('/api/inventory/intelligence')
        .query({ storeId: testStoreId, productId: testOtherProductId })
        .expect(200),
    ]);
    const statsRowC = statsC.body.inventoryOverview.find(
      (r: any) => r.productId === testOtherProductId && r.storeId === testStoreId,
    );
    const intelRowC = intelC.body.items[0];
    expect(statsRowC).toMatchObject({
      currentStock: 30,
      incomingOrderQty: 100,
      effectiveAvailableStock: 130,
      originalRecommendedOrderQty: 90,
      remainingReplenishment: 0,
      status: 'INCOMING_STOCK',
    });
    expect(statsRowC.status).toBe(intelRowC.status);
    expect(statsRowC.remainingReplenishment).toBe(intelRowC.remainingReplenishment);
  });
});
