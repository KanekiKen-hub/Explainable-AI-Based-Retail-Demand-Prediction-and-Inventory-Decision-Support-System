import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildIntelligenceQueryParams,
  buildInventorySummaryCards,
  filterIntelligenceBySearch,
} from './inventoryIntelligenceHelpers.js';

test('buildIntelligenceQueryParams maps active filters and omits ALL defaults', () => {
  assert.deepEqual(
    buildIntelligenceQueryParams({
      storeFilter: 'ALL',
      categoryFilter: 'ALL',
      statusFilter: 'ALL',
      forecastFilter: 'ALL',
      replenishmentFilter: 'ALL',
      sortBy: 'highest_replenishment',
    }),
    { sortBy: 'highest_replenishment' },
  );

  assert.deepEqual(
    buildIntelligenceQueryParams({
      storeFilter: 'S001',
      categoryFilter: 'Electronics',
      statusFilter: 'REPLENISHMENT_REQUIRED',
      forecastFilter: 'WITH_FORECAST',
      replenishmentFilter: 'REQUIRED',
      sortBy: 'lowest_stock',
    }),
    {
      storeId: 'S001',
      category: 'Electronics',
      status: 'REPLENISHMENT_REQUIRED',
      hasForecast: 'true',
      needsReplenishment: 'true',
      sortBy: 'lowest_stock',
    },
  );
});

test('filterIntelligenceBySearch matches SKU, product name, category, and store ID', () => {
  const items = [
    {
      productId: 'P0001',
      storeId: 'S001',
      product: { name: 'Smartphone Ultra 5G', sku: 'P0001', category: 'Electronics' },
      store: { name: 'Downtown Flagship' },
    },
    {
      productId: 'P0004',
      storeId: 'S003',
      product: { name: 'Cotton Crew T-Shirt', sku: 'P0004', category: 'Clothing' },
      store: { name: 'West End Outlet' },
    },
  ];

  assert.equal(filterIntelligenceBySearch(items, 'smartphone').length, 1);
  assert.equal(filterIntelligenceBySearch(items, 'S003').length, 1);
  assert.equal(filterIntelligenceBySearch(items, '').length, 2);
});

test('buildInventorySummaryCards maps live DB summary metrics cleanly', () => {
  const cards = buildInventorySummaryCards({
    totalPositions: 6,
    configuredInventoryCount: 6,
    totalUnitsInStock: 745,
    replenishmentRequiredCount: 2,
    outOfStockCount: 1,
    incomingStockCount: 2,
    noForecastCount: 3,
    totalOutstandingIncomingUnits: 45,
    totalRemainingReplenishmentUnits: 60,
  });

  assert.equal(cards[0].value, 6);
  assert.equal(cards[1].value, '745');
  assert.equal(cards[2].value, 2);
  assert.equal(cards[2].unit, '60 additional units needed');
  assert.equal(cards[3].value, 1);
  assert.equal(cards[4].value, 2);
  assert.equal(cards[4].unit, '45 outstanding units');
  assert.equal(cards[5].value, 3);
});
