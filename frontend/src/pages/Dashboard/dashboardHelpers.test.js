import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDashboardKpis,
  formatLatestPredictionLabel,
  getDashboardInventoryAction,
} from './dashboardHelpers.js';

test('buildDashboardKpis maps live DB stats accurately and returns safe zero/empty states', () => {
  const emptyKpis = buildDashboardKpis({
    period: { range: '30d', label: 'Last 30 days' },
    operational: {
      totalProducts: 20,
      activeProducts: 19,
      totalStores: 5,
      activeStores: 5,
      activeSuppliers: 0,
      totalInventoryRecords: 6,
      totalUnitsInStock: 745,
      openPurchaseOrders: 0,
      totalOutstandingOrderUnits: 0,
    },
    forecasts: {
      totalPredictions: 0,
      uniqueForecastedPairs: 0,
      avgPredictedDemand: null,
    },
    inventorySummary: {
      zeroStockCount: 0,
      lowStockCount: 0,
      reorderRecommendedCount: 0,
      replenishmentRequiredCount: 0,
    },
  });

  assert.equal(emptyKpis[0].value, 745);
  assert.equal(emptyKpis[1].value, 0);
  assert.equal(emptyKpis[2].value, '—');
  assert.equal(emptyKpis[2].trend, 'No forecasts recorded (Last 30 days)');
  assert.equal(emptyKpis[3].value, 0);
  assert.equal(emptyKpis[4].value, '19 / 5');

  const populatedKpis = buildDashboardKpis({
    period: { range: '7d', label: 'Last 7 days' },
    operational: {
      totalProducts: 20,
      activeProducts: 20,
      totalStores: 5,
      activeStores: 5,
      activeSuppliers: 2,
      totalInventoryRecords: 6,
      totalUnitsInStock: 500,
      openPurchaseOrders: 3,
      totalOutstandingOrderUnits: 120,
    },
    forecasts: {
      totalPredictions: 4,
      uniqueForecastedPairs: 2,
      avgPredictedDemand: 88.5,
    },
    inventorySummary: {
      zeroStockCount: 1,
      lowStockCount: 1,
      reorderRecommendedCount: 1,
      replenishmentRequiredCount: 2,
    },
  });

  assert.equal(populatedKpis[1].value, 2);
  assert.equal(populatedKpis[2].value, '88.5');
  assert.equal(populatedKpis[3].value, 3);
  assert.equal(populatedKpis[3].trend, '120 outstanding incoming units');
});

test('formatLatestPredictionLabel handles null and valid ISO dates cleanly', () => {
  assert.equal(formatLatestPredictionLabel(null), 'No forecasts recorded yet');
  assert.match(
    formatLatestPredictionLabel('2026-12-01T14:00:00.000Z'),
    /^Latest forecast: /,
  );
});

test('getDashboardInventoryAction preserves ML recommendation and prevents Create PO CTA when fully covered by incoming stock', () => {
  // Scenario A: No incoming stock -> Create PO
  const scenarioA = getDashboardInventoryAction({
    productId: 'P0001',
    storeId: 'S001',
    latestPredictionId: 'pred-1',
    incomingOrderQty: 0,
    originalRecommendedOrderQty: 90,
    remainingReplenishment: 90,
    status: 'REPLENISHMENT_REQUIRED',
  });
  assert.equal(scenarioA.type, 'CREATE_PO');
  assert.equal(scenarioA.label, 'Create PO →');
  assert.equal(scenarioA.to, '/purchase-orders/new?predictionId=pred-1');

  // Scenario B: Partially covered -> Order Remaining (40 u)
  const scenarioB = getDashboardInventoryAction({
    productId: 'P0001',
    storeId: 'S001',
    latestPredictionId: 'pred-1',
    incomingOrderQty: 50,
    originalRecommendedOrderQty: 90,
    remainingReplenishment: 40,
    status: 'REPLENISHMENT_REQUIRED',
  });
  assert.equal(scenarioB.type, 'CREATE_PO');
  assert.equal(scenarioB.label, 'Order Remaining (40 u) →');

  // Scenario C: Fully covered -> No Create PO CTA
  const scenarioC = getDashboardInventoryAction({
    productId: 'P0001',
    storeId: 'S001',
    latestPredictionId: 'pred-1',
    incomingOrderQty: 100,
    originalRecommendedOrderQty: 90,
    remainingReplenishment: 0,
    status: 'INCOMING_STOCK',
  });
  assert.equal(scenarioC.type, 'INCOMING_COVERED');
  assert.equal(scenarioC.label, 'Incoming PO Covers Need');
  assert.equal(scenarioC.to, '/inventory?storeId=S001');

  // Adequate stock or no forecast -> Forecast link
  const adequate = getDashboardInventoryAction({
    productId: 'P0004',
    storeId: 'S002',
    latestPredictionId: 'pred-2',
    incomingOrderQty: 0,
    originalRecommendedOrderQty: 0,
    remainingReplenishment: 0,
    status: 'ADEQUATE_STOCK',
  });
  assert.equal(adequate.type, 'VIEW_FORECAST');
  assert.equal(adequate.label, 'Forecast →');
});
