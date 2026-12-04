import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAnalyticsQueryParams,
  buildAnalyticsSummaryCards,
  formatBenchmarkRows,
  formatGlobalShapFeatures,
} from './analyticsHelpers.js';

test('buildAnalyticsQueryParams handles preset ranges vs custom dates cleanly', () => {
  assert.deepEqual(
    buildAnalyticsQueryParams({
      range: '30d',
      from: '',
      to: '',
      storeFilter: 'S001',
      categoryFilter: 'Electronics',
      granularity: 'week',
    }),
    {
      range: '30d',
      storeId: 'S001',
      category: 'Electronics',
      granularity: 'week',
    },
  );

  assert.deepEqual(
    buildAnalyticsQueryParams({
      range: '30d',
      from: '2026-12-01',
      to: '2026-12-05',
      granularity: 'month',
    }),
    {
      from: '2026-12-01',
      to: '2026-12-05',
      granularity: 'month',
    },
  );
});

test('buildAnalyticsSummaryCards distinguishes forecasts vs unique SKUs and renders safe empty states', () => {
  const emptyCards = buildAnalyticsSummaryCards({
    demand: { summary: { totalPredictions: 0, uniqueProducts: 0, avgPredictedDemand: null } },
    inventory: { summary: { totalUnitsInStock: 745, outOfStockCount: 0, totalRemainingReplenishmentUnits: 0 } },
    procurement: { summary: { netQuantityVariance: null, comparedItemCount: 0 } },
  });

  assert.equal(emptyCards[0].value, 0);
  assert.equal(emptyCards[1].value, '—');
  assert.equal(emptyCards[2].value, '745 u');
  assert.equal(emptyCards[3].value, '—');

  const populatedCards = buildAnalyticsSummaryCards({
    demand: {
      summary: {
        totalPredictions: 5,
        uniqueProducts: 2,
        uniqueStores: 1,
        avgPredictedDemand: 92.4,
        minPredictedDemand: 60,
        maxPredictedDemand: 120,
      },
    },
    inventory: {
      summary: { totalUnitsInStock: 100, outOfStockCount: 1, totalRemainingReplenishmentUnits: 45 },
    },
    procurement: {
      summary: {
        netQuantityVariance: 14,
        comparedItemCount: 2,
        ordersWithManualAdjustment: 1,
        ordersMatchingRecommendation: 1,
      },
    },
  });

  assert.equal(populatedCards[0].subtitle, '2 unique SKUs · 1 stores');
  assert.equal(populatedCards[1].value, '92.4 u');
  assert.equal(populatedCards[3].value, '+14 u');
});

test('formatGlobalShapFeatures and formatBenchmarkRows enforce verification and prevent fabricated defaults', () => {
  assert.deepEqual(formatGlobalShapFeatures({ available: false, verified: false, features: [{ feature: 'X' }] }), []);
  assert.deepEqual(formatGlobalShapFeatures({ available: true, verified: false, features: [{ feature: 'X' }] }), []);

  const validFeatures = Array.from({ length: 20 }, (_, i) => ({
    rank: i + 1,
    feature: `F${i}`,
    meanAbsoluteShap: 20 - i,
  }));
  assert.equal(
    formatGlobalShapFeatures({ available: true, verified: true, features: validFeatures }, false, 15).length,
    15,
  );
  assert.equal(
    formatGlobalShapFeatures({ available: true, verified: true, features: validFeatures }, true, 15).length,
    20,
  );

  assert.deepEqual(formatBenchmarkRows({ phase1Benchmark: { available: false } }), []);
  assert.equal(
    formatBenchmarkRows({
      phase1Benchmark: {
        available: true,
        models: [{ model: 'Random Forest', r2: 0.8461, isActiveModel: true }],
      },
    })[0].model,
    'Random Forest',
  );
});
