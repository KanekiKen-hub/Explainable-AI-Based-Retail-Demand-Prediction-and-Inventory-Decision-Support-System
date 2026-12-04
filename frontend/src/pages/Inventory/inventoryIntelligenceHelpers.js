export const INTELLIGENCE_STATUS_OPTIONS = [
  { key: 'ALL', label: 'All Statuses' },
  { key: 'OUT_OF_STOCK', label: 'Out of Stock' },
  { key: 'REPLENISHMENT_REQUIRED', label: 'Replenishment Required' },
  { key: 'INCOMING_STOCK', label: 'Incoming Stock' },
  { key: 'LOW_STOCK', label: 'Low Stock' },
  { key: 'ADEQUATE_STOCK', label: 'Adequate Stock' },
  { key: 'NO_FORECAST', label: 'No Forecast' },
  { key: 'INSUFFICIENT_DATA', label: 'Insufficient Data' },
];

export const INTELLIGENCE_SORT_OPTIONS = [
  { key: 'highest_replenishment', label: 'Priority: Highest Replenishment Need' },
  { key: 'lowest_stock', label: 'Lowest Current Stock' },
  { key: 'highest_demand', label: 'Highest Predicted Demand' },
  { key: 'largest_incoming', label: 'Largest Incoming Quantity' },
  { key: 'default', label: 'Store / Product Order' },
];

export function buildIntelligenceQueryParams({
  storeFilter,
  categoryFilter,
  statusFilter,
  forecastFilter,
  replenishmentFilter,
  sortBy,
}) {
  const params = {};
  if (storeFilter && storeFilter !== 'ALL') params.storeId = storeFilter;
  if (categoryFilter && categoryFilter !== 'ALL') params.category = categoryFilter;
  if (statusFilter && statusFilter !== 'ALL') params.status = statusFilter;
  if (forecastFilter === 'WITH_FORECAST') params.hasForecast = 'true';
  if (forecastFilter === 'NO_FORECAST') params.hasForecast = 'false';
  if (replenishmentFilter === 'REQUIRED') params.needsReplenishment = 'true';
  if (sortBy) params.sortBy = sortBy;
  return params;
}

export function filterIntelligenceBySearch(items = [], searchTerm = '') {
  const q = searchTerm.trim().toLowerCase();
  if (!q) return items;
  return items.filter(
    (item) =>
      (item.productId || '').toLowerCase().includes(q) ||
      (item.storeId || '').toLowerCase().includes(q) ||
      (item.product?.name || '').toLowerCase().includes(q) ||
      (item.product?.sku || '').toLowerCase().includes(q) ||
      (item.product?.category || '').toLowerCase().includes(q) ||
      (item.store?.name || '').toLowerCase().includes(q),
  );
}

export function buildInventorySummaryCards(summary) {
  const s = summary || {};
  return [
    {
      label: 'Inventory Positions',
      value: Number(s.configuredInventoryCount ?? 0),
      unit: `${Number(s.totalPositions ?? 0)} tracked pairs`,
      color: '#2563eb',
    },
    {
      label: 'Units Currently In Stock',
      value: Number(s.totalUnitsInStock ?? 0).toLocaleString(),
      unit: 'authoritative DB units',
      color: '#0d9488',
    },
    {
      label: 'Replenishment Required',
      value: Number(s.replenishmentRequiredCount ?? 0),
      unit: `${Number(s.totalRemainingReplenishmentUnits ?? 0).toLocaleString()} additional units needed`,
      color: Number(s.replenishmentRequiredCount ?? 0) > 0 ? '#dc2626' : '#10b981',
    },
    {
      label: 'Out of Stock',
      value: Number(s.outOfStockCount ?? 0),
      unit: 'zero-stock positions',
      color: Number(s.outOfStockCount ?? 0) > 0 ? '#b91c1c' : '#10b981',
    },
    {
      label: 'Incoming PO Stock',
      value: Number(s.incomingStockCount ?? 0),
      unit: `${Number(s.totalOutstandingIncomingUnits ?? 0).toLocaleString()} outstanding units`,
      color: '#7c3aed',
    },
    {
      label: 'Awaiting Forecast',
      value: Number(s.noForecastCount ?? 0),
      unit: 'positions without prediction',
      color: '#64748b',
    },
  ];
}
