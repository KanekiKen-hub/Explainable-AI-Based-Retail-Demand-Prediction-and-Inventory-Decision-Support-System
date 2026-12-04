export const ANALYTICS_RANGES = [
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: '90d', label: '90D' },
  { key: 'all', label: 'All' },
];

export const ANALYTICS_GRANULARITIES = [
  { key: 'day', label: 'Daily' },
  { key: 'week', label: 'Weekly' },
  { key: 'month', label: 'Monthly' },
];

export function buildAnalyticsQueryParams({
  range = '30d',
  from = '',
  to = '',
  storeFilter = 'ALL',
  categoryFilter = 'ALL',
  granularity = 'day',
}) {
  const params = {};
  if (from.trim() || to.trim()) {
    if (from.trim()) params.from = from.trim();
    if (to.trim()) params.to = to.trim();
  } else if (range) {
    params.range = range;
  }
  if (storeFilter && storeFilter !== 'ALL') params.storeId = storeFilter;
  if (categoryFilter && categoryFilter !== 'ALL') params.category = categoryFilter;
  if (granularity) params.granularity = granularity;
  return params;
}

export function buildAnalyticsSummaryCards({ demand, inventory, procurement }) {
  const dSum = demand?.summary || {};
  const iSum = inventory?.summary || {};
  const pSum = procurement?.summary || {};

  const totalPreds = Number(dSum.totalPredictions ?? 0);
  const uniqueProds = Number(dSum.uniqueProducts ?? 0);
  const avgDemand = dSum.avgPredictedDemand;
  const totalStock = Number(iSum.totalUnitsInStock ?? 0);
  const repNeed = Number(iSum.totalRemainingReplenishmentUnits ?? 0);
  const netVariance = pSum.netQuantityVariance;

  return [
    {
      title: 'Forecast Runs',
      value: totalPreds,
      subtitle: `${uniqueProds} unique SKUs · ${Number(dSum.uniqueStores ?? 0)} stores`,
      color: '#2563eb',
    },
    {
      title: 'Avg Predicted Demand',
      value:
        avgDemand !== null && avgDemand !== undefined
          ? `${Number(avgDemand).toLocaleString(undefined, { maximumFractionDigits: 2 })} u`
          : '—',
      subtitle:
        totalPreds > 0
          ? `Range: ${dSum.minPredictedDemand} – ${dSum.maxPredictedDemand} u`
          : 'No saved forecasts in period',
      color: '#0d9488',
    },
    {
      title: 'Current DB Stock',
      value: `${totalStock.toLocaleString()} u`,
      subtitle: `${Number(iSum.outOfStockCount ?? 0)} zero stock · ${repNeed.toLocaleString()} u still needed`,
      color: '#10b981',
    },
    {
      title: 'PO Quantity Variance',
      value:
        netVariance !== null && netVariance !== undefined
          ? `${netVariance > 0 ? '+' : ''}${netVariance} u`
          : '—',
      subtitle:
        Number(pSum.comparedItemCount ?? 0) > 0
          ? `${pSum.ordersWithManualAdjustment} adjusted · ${pSum.ordersMatchingRecommendation} exact ML match`
          : 'No forecast-linked POs in period',
      color: '#7c3aed',
    },
  ];
}

export function formatGlobalShapFeatures(globalData, showAll = false, limit = 15) {
  if (!globalData?.available || !globalData?.verified || !Array.isArray(globalData.features)) {
    return [];
  }
  return showAll ? globalData.features : globalData.features.slice(0, limit);
}

export function formatBenchmarkRows(performanceData) {
  const benchmark = performanceData?.phase1Benchmark;
  if (!benchmark?.available || !Array.isArray(benchmark.models)) {
    return [];
  }
  return benchmark.models;
}
