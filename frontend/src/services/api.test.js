import assert from 'node:assert/strict';
import test from 'node:test';
import api, { apiClient } from './api.js';

function withMockAdapter(handler) {
  const originalAdapter = apiClient.defaults.adapter;
  apiClient.defaults.adapter = async (config) => {
    const result = await handler(config);
    return {
      data: result.data,
      status: result.status ?? 200,
      statusText: result.statusText ?? 'OK',
      headers: {},
      config,
    };
  };
  return () => {
    apiClient.defaults.adapter = originalAdapter;
  };
}

test('api service fetches products, stores, inventory, and history from backend endpoints', async () => {
  const calls = [];
  const restore = withMockAdapter(async (config) => {
    calls.push({ method: config.method, url: config.url, params: config.params });
    if (config.url === '/products') return { data: [{ id: 'P0001', name: 'Phone' }] };
    if (config.url === '/stores') return { data: [{ id: 'S001', name: 'Flagship' }] };
    if (config.url === '/inventory') return { data: [{ id: 'inv-1', currentStock: 45 }] };
    if (config.url === '/inventory/P0001/S001') {
      return { data: { productId: 'P0001', storeId: 'S001', currentStock: 45 } };
    }
    if (config.url === '/predictions/history') {
      return { data: { items: [{ id: 'h-1' }], total: 1, page: 1, limit: 10 } };
    }
    return { data: {} };
  });

  try {
    const products = await api.getProducts({ active: 'true' });
    const stores = await api.getStores();
    const inventory = await api.getInventory();
    const pair = await api.getInventoryByPair('P0001', 'S001');
    const history = await api.getPredictionHistory({ limit: 10 });

    assert.equal(products.success, true);
    assert.equal(products.data[0].id, 'P0001');
    assert.equal(stores.success, true);
    assert.equal(inventory.success, true);
    assert.equal(pair.data.currentStock, 45);
    assert.equal(history.data.total, 1);
    assert.deepEqual(
      calls.map((c) => `${c.method}:${c.url}`),
      [
        'get:/products',
        'get:/stores',
        'get:/inventory',
        'get:/inventory/P0001/S001',
        'get:/predictions/history',
      ],
    );
  } finally {
    restore();
  }
});

test('api service sends inventory updates and surfaces backend validation errors cleanly', async () => {
  const restore = withMockAdapter(async (config) => {
    if (config.method === 'put' && config.url === '/inventory/P0001/S002') {
      return { data: { productId: 'P0001', storeId: 'S002', currentStock: 60 } };
    }
    if (config.method === 'post' && config.url === '/predictions') {
      const err = new Error('Request failed with status code 400');
      err.response = {
        status: 400,
        data: { message: ['Product P0001 is inactive', 'Store S001 is inactive'] },
      };
      throw err;
    }
    return { data: {} };
  });

  try {
    const updated = await api.updateInventory('P0001', 'S002', { currentStock: 60 });
    assert.equal(updated.success, true);
    assert.equal(updated.data.currentStock, 60);

    const failedPrediction = await api.predictDemand({ productId: 'P0001' });
    assert.equal(failedPrediction.success, false);
    assert.equal(
      failedPrediction.error,
      'Product P0001 is inactive; Store S001 is inactive',
    );
  } finally {
    restore();
  }
});

test('api service supports suppliers, purchase orders, and goods receipts', async () => {
  const calls = [];
  const restore = withMockAdapter(async (config) => {
    calls.push(`${config.method}:${config.url}`);
    if (config.method === 'post' && config.url === '/suppliers') {
      return { status: 201, data: { id: 'sup-1', name: 'Acme Supply' } };
    }
    if (config.method === 'get' && config.url === '/suppliers/by-product/P0001') {
      return { data: [{ supplierId: 'sup-1', supplierName: 'Acme Supply', leadTimeDays: 4 }] };
    }
    if (config.method === 'post' && config.url === '/purchase-orders') {
      return { status: 201, data: { id: 'po-1', status: 'DRAFT' } };
    }
    if (config.method === 'post' && config.url === '/purchase-orders/po-1/approve') {
      return { data: { id: 'po-1', status: 'APPROVED' } };
    }
    if (config.method === 'post' && config.url === '/purchase-orders/po-1/order') {
      return { data: { id: 'po-1', status: 'ORDERED' } };
    }
    if (config.method === 'post' && config.url === '/purchase-orders/po-1/receipts') {
      return { status: 201, data: { purchaseOrder: { id: 'po-1', status: 'RECEIVED' } } };
    }
    return { data: {} };
  });

  try {
    const sup = await api.createSupplier({ name: 'Acme Supply' });
    const byProd = await api.getSuppliersByProduct('P0001');
    const po = await api.createPurchaseOrder({ supplierId: 'sup-1', storeId: 'S001', items: [] });
    const approved = await api.approvePurchaseOrder('po-1');
    const ordered = await api.markPurchaseOrderOrdered('po-1');
    const received = await api.receiveGoods('po-1', { items: [] });

    assert.equal(sup.data.id, 'sup-1');
    assert.equal(byProd.data[0].leadTimeDays, 4);
    assert.equal(po.data.status, 'DRAFT');
    assert.equal(approved.data.status, 'APPROVED');
    assert.equal(ordered.data.status, 'ORDERED');
    assert.equal(received.data.purchaseOrder.status, 'RECEIVED');
    assert.deepEqual(calls, [
      'post:/suppliers',
      'get:/suppliers/by-product/P0001',
      'post:/purchase-orders',
      'post:/purchase-orders/po-1/approve',
      'post:/purchase-orders/po-1/order',
      'post:/purchase-orders/po-1/receipts',
    ]);
  } finally {
    restore();
  }
});

test('api.getStats forwards range parameter and returns error cleanly on failure', async () => {
  const seenParams = [];
  let shouldFail = false;
  const restore = withMockAdapter(async (config) => {
    if (shouldFail) {
      const err = new Error('Network Error');
      throw err;
    }
    if (config.url === '/stats') {
      seenParams.push(config.params);
      return {
        data: {
          period: { range: '7d', label: 'Last 7 days' },
          operational: { totalUnitsInStock: 745 },
          forecasts: { totalPredictions: 0, avgPredictedDemand: null },
          inventorySummary: { distribution: [] },
          purchaseOrderBreakdown: [],
          inventoryOverview: [],
        },
      };
    }
    return { data: {} };
  });

  try {
    const ok = await api.getStats({ range: '7d' });
    assert.equal(ok.success, true);
    assert.equal(ok.data.operational.totalUnitsInStock, 745);
    assert.deepEqual(seenParams, [{ range: '7d' }]);

    shouldFail = true;
    const failed = await api.getStats({ range: '30d' });
    assert.equal(failed.success, false);
    assert.equal(failed.error, 'Network Error');
  } finally {
    restore();
  }
});

test('api.getPredictionExplanation retrieves stored SHAP payload and handles 404/network errors cleanly', async () => {
  const restore = withMockAdapter(async (config) => {
    if (config.url === '/predictions/history/pred-1/explanation') {
      return {
        data: {
          predictionId: 'pred-1',
          explanationStatus: 'AVAILABLE',
          explanationAvailable: true,
          explanation: { baseValue: 82.4, features: [] },
        },
      };
    }
    if (config.url === '/predictions/history/pred-missing/explanation') {
      const err = new Error('Not Found');
      err.response = { status: 404, data: { message: 'Prediction pred-missing was not found.' } };
      throw err;
    }
    return { data: {} };
  });

  try {
    const ok = await api.getPredictionExplanation('pred-1');
    assert.equal(ok.success, true);
    assert.equal(ok.data.explanationAvailable, true);
    assert.equal(ok.data.explanation.baseValue, 82.4);

    const missing = await api.getPredictionExplanation('pred-missing');
    assert.equal(missing.success, false);
    assert.equal(missing.status, 404);
    assert.equal(missing.error, 'Prediction pred-missing was not found.');
  } finally {
    restore();
  }
});

test('api.getInventoryIntelligence forwards filters and surfaces API errors cleanly', async () => {
  const seenParams = [];
  let failNext = false;
  const restore = withMockAdapter(async (config) => {
    if (failNext) {
      throw new Error('Backend timeout');
    }
    if (config.url === '/inventory/intelligence') {
      seenParams.push(config.params);
      return {
        data: {
          summary: { totalPositions: 1, totalUnitsInStock: 40 },
          totalCount: 1,
          filteredCount: 1,
          items: [{ productId: 'P0001', storeId: 'S001', remainingReplenishment: 50 }],
        },
      };
    }
    return { data: {} };
  });

  try {
    const ok = await api.getInventoryIntelligence({ storeId: 'S001', sortBy: 'highest_replenishment' });
    assert.equal(ok.success, true);
    assert.equal(ok.data.items[0].remainingReplenishment, 50);
    assert.deepEqual(seenParams, [{ storeId: 'S001', sortBy: 'highest_replenishment' }]);

    failNext = true;
    const errRes = await api.getInventoryIntelligence();
    assert.equal(errRes.success, false);
    assert.equal(errRes.error, 'Backend timeout');
  } finally {
    restore();
  }
});

test('api service fetches analytics endpoints and propagates errors cleanly', async () => {
  const seenRequests = [];
  let failNext = false;

  const restore = withMockAdapter(async (config) => {
    seenRequests.push({ url: config.url, params: config.params });
    if (failNext) {
      throw new Error('Analytics service unavailable');
    }
    if (config.url === '/analytics/demand') {
      return { data: { summary: { totalPredictions: 4 } } };
    }
    if (config.url === '/analytics/inventory') {
      return { data: { valuationAvailable: false, summary: { totalUnitsInStock: 120 } } };
    }
    if (config.url === '/analytics/procurement') {
      return { data: { summary: { totalOrders: 3 } } };
    }
    if (config.url === '/analytics/explainability/global') {
      return { data: { available: true, verified: true, featureCount: 54 } };
    }
    if (config.url === '/analytics/forecast-performance') {
      return { data: { actualObservationsAvailable: false } };
    }
    return { data: {} };
  });

  try {
    const demandRes = await api.getDemandAnalytics({ range: '30d', granularity: 'day' });
    const invRes = await api.getInventoryAnalytics({ storeId: 'S001' });
    const procRes = await api.getProcurementAnalytics({ range: 'all', category: 'Electronics' });
    const globalRes = await api.getGlobalExplainability();
    const perfRes = await api.getForecastPerformance();

    assert.equal(demandRes.success, true);
    assert.equal(demandRes.data.summary.totalPredictions, 4);
    assert.equal(invRes.success, true);
    assert.equal(invRes.data.valuationAvailable, false);
    assert.equal(procRes.success, true);
    assert.equal(procRes.data.summary.totalOrders, 3);
    assert.equal(globalRes.success, true);
    assert.equal(globalRes.data.featureCount, 54);
    assert.equal(perfRes.success, true);
    assert.equal(perfRes.data.actualObservationsAvailable, false);
    assert.deepEqual(seenRequests, [
      { url: '/analytics/demand', params: { range: '30d', granularity: 'day' } },
      { url: '/analytics/inventory', params: { storeId: 'S001' } },
      { url: '/analytics/procurement', params: { range: 'all', category: 'Electronics' } },
      { url: '/analytics/explainability/global', params: undefined },
      { url: '/analytics/forecast-performance', params: undefined },
    ]);

    failNext = true;
    const errRes = await api.getProcurementAnalytics();
    assert.equal(errRes.success, false);
    assert.equal(errRes.error, 'Analytics service unavailable');
  } finally {
    restore();
  }
});
