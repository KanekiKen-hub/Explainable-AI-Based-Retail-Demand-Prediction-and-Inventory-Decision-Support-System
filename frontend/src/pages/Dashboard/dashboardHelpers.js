export const DASHBOARD_RANGES = [
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: '90d', label: '90D' },
  { key: 'all', label: 'All' },
];

export function buildDashboardKpis(stats) {
  const op = stats?.operational || {};
  const fc = stats?.forecasts || {};
  const inv = stats?.inventorySummary || {};
  const periodLabel = stats?.period?.label || 'Selected window';

  const activeProducts = Number(op.activeProducts ?? 0);
  const totalProducts = Number(op.totalProducts ?? 0);
  const activeStores = Number(op.activeStores ?? 0);
  const totalStores = Number(op.totalStores ?? 0);
  const activeSuppliers = Number(op.activeSuppliers ?? 0);
  const totalUnitsInStock = Number(op.totalUnitsInStock ?? 0);
  const totalInventoryRecords = Number(op.totalInventoryRecords ?? 0);
  const openPurchaseOrders = Number(op.openPurchaseOrders ?? 0);
  const totalOutstandingOrderUnits = Number(op.totalOutstandingOrderUnits ?? 0);
  const totalPredictions = Number(fc.totalPredictions ?? 0);
  const uniqueForecastedPairs = Number(fc.uniqueForecastedPairs ?? 0);
  const avgPredictedDemand = fc.avgPredictedDemand;
  const zeroStockCount = Number(inv.zeroStockCount ?? 0);
  const lowStockCount = Number(inv.lowStockCount ?? 0);
  const replenishmentRequiredCount = Number(
    inv.replenishmentRequiredCount ?? inv.reorderRecommendedCount ?? 0,
  );
  const attentionCount = zeroStockCount + lowStockCount + replenishmentRequiredCount;

  return [
    {
      title: 'Units In Stock',
      value: totalUnitsInStock,
      unit: 'units',
      trend: `${totalInventoryRecords} product–store records`,
      trendType: totalUnitsInStock > 0 ? 'up' : 'neutral',
      color: 'emerald',
    },
    {
      title: 'Replenishment Alerts',
      value: replenishmentRequiredCount,
      unit: 'SKUs',
      trend: `${zeroStockCount} zero stock · ${attentionCount} need attention`,
      trendType: replenishmentRequiredCount > 0 || zeroStockCount > 0 ? 'down' : 'up',
      color: replenishmentRequiredCount > 0 || zeroStockCount > 0 ? 'amber' : 'emerald',
    },
    {
      title: 'Avg Predicted Demand',
      value:
        avgPredictedDemand !== null && avgPredictedDemand !== undefined
          ? Number(avgPredictedDemand).toLocaleString(undefined, {
              maximumFractionDigits: 2,
            })
          : '—',
      unit: avgPredictedDemand !== null && avgPredictedDemand !== undefined ? 'units' : '',
      trend:
        totalPredictions > 0
          ? `${totalPredictions} forecasts (${uniqueForecastedPairs} pairs) · ${periodLabel}`
          : `No forecasts recorded (${periodLabel})`,
      trendType: 'neutral',
      color: 'blue',
    },
    {
      title: 'Open Purchase Orders',
      value: openPurchaseOrders,
      unit: 'orders',
      trend: `${totalOutstandingOrderUnits.toLocaleString()} outstanding incoming units`,
      trendType: openPurchaseOrders > 0 ? 'up' : 'neutral',
      color: 'purple',
    },
    {
      title: 'Active Network',
      value: `${activeProducts} / ${activeStores}`,
      unit: 'SKUs / Stores',
      trend: `${activeSuppliers} active suppliers (${totalProducts} SKUs · ${totalStores} stores total)`,
      trendType: 'neutral',
      color: 'teal',
    },
  ];
}

export function formatLatestPredictionLabel(isoString) {
  if (!isoString) return 'No forecasts recorded yet';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return 'Unavailable';
  return `Latest forecast: ${d.toLocaleString()}`;
}

export function getDashboardInventoryAction(item) {
  const remaining =
    item?.remainingReplenishment !== undefined
      ? item.remainingReplenishment
      : item?.recommendedOrder;
  const incomingQty = Number(item?.incomingOrderQty ?? 0);

  if (
    remaining !== null &&
    remaining !== undefined &&
    remaining > 0 &&
    item?.latestPredictionId
  ) {
    return {
      type: 'CREATE_PO',
      label: incomingQty > 0 ? `Order Remaining (${remaining} u) →` : 'Create PO →',
      to: `/purchase-orders/new?predictionId=${encodeURIComponent(item.latestPredictionId)}`,
    };
  }

  if (incomingQty > 0 && (remaining === 0 || item?.status === 'INCOMING_STOCK')) {
    return {
      type: 'INCOMING_COVERED',
      label: 'Incoming PO Covers Need',
      to: `/inventory?storeId=${encodeURIComponent(item?.storeId || '')}`,
    };
  }

  return {
    type: 'VIEW_FORECAST',
    label: 'Forecast →',
    to: `/forecast?productId=${encodeURIComponent(item?.productId || '')}`,
  };
}
