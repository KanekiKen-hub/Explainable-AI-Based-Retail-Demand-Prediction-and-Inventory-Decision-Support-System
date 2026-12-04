import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { CATEGORIES } from '../../utils/constants';
import {
  CategoryDemandBarChart,
  LiveDemandTrendChart,
  ProcurementStatusBarChart,
  StoreStockChart,
} from '../../components/analytics/AnalyticsCharts';
import {
  ANALYTICS_GRANULARITIES,
  ANALYTICS_RANGES,
  buildAnalyticsQueryParams,
  buildAnalyticsSummaryCards,
  formatBenchmarkRows,
  formatGlobalShapFeatures,
} from './analyticsHelpers';

export default function Analytics() {
  const [range, setRange] = useState('30d');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [granularity, setGranularity] = useState('day');
  const [storeFilter, setStoreFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [showAllGlobalShap, setShowAllGlobalShap] = useState(false);

  const [stores, setStores] = useState([]);
  const [demand, setDemand] = useState(null);
  const [inventory, setInventory] = useState(null);
  const [procurement, setProcurement] = useState(null);
  const [globalShap, setGlobalShap] = useState(null);
  const [performance, setPerformance] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadAnalytics() {
      const queryParams = buildAnalyticsQueryParams({
        range,
        from: fromDate,
        to: toDate,
        storeFilter,
        categoryFilter,
        granularity,
      });

      const [
        storesRes,
        demandRes,
        invRes,
        procRes,
        shapRes,
        perfRes,
      ] = await Promise.all([
        api.getStores(),
        api.getDemandAnalytics(queryParams),
        api.getInventoryAnalytics(queryParams),
        api.getProcurementAnalytics(queryParams),
        api.getGlobalExplainability(),
        api.getForecastPerformance(),
      ]);
      if (cancelled) return;

      if (!demandRes.success || !invRes.success || !procRes.success) {
        setError(
          demandRes.error ||
            invRes.error ||
            procRes.error ||
            'Unable to load business analytics from backend.',
        );
        setLoading(false);
        return;
      }

      setStores(storesRes.success && Array.isArray(storesRes.data) ? storesRes.data : []);
      setDemand(demandRes.data);
      setInventory(invRes.data);
      setProcurement(procRes.data);
      setGlobalShap(shapRes.success ? shapRes.data : { available: false, verified: false, features: [] });
      setPerformance(perfRes.success ? perfRes.data : null);
      setError(null);
      setLoading(false);
    }
    loadAnalytics();
    return () => {
      cancelled = true;
    };
  }, [range, fromDate, toDate, storeFilter, categoryFilter, granularity, reloadTick]);

  const applyFilter = (setter, value) => {
    setLoading(true);
    setError(null);
    setter(value);
  };

  if (loading && !demand) {
    return <LoadingSpinner message="Loading live business analytics..." />;
  }

  if (error) {
    return (
      <div className="page-container">
        <div
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '12px',
            padding: '24px',
            marginTop: '24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '16px',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ fontWeight: 700, color: '#b91c1c', marginBottom: '4px' }}>
              Failed to Load Business Analytics
            </div>
            <div style={{ fontSize: '13.5px', color: '#64748b' }}>{error}</div>
          </div>
          <button
            type="button"
            onClick={triggerReload}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: '1px solid #fca5a5',
              background: '#ffffff',
              color: '#b91c1c',
              fontWeight: 600,
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const summaryCards = buildAnalyticsSummaryCards({ demand, inventory, procurement });
  const topProducts = demand?.highestDemandProducts || [];
  const lowProducts = demand?.lowestDemandProducts || [];
  const comparisons = demand?.historicalComparisons || [];
  const invStores = inventory?.byStore || [];
  const invCategories = inventory?.byCategory || [];
  const procSum = procurement?.summary || {};
  const varianceItems = procurement?.varianceItems || [];
  const globalFeatures = formatGlobalShapFeatures(globalShap, showAllGlobalShap, 15);
  const maxGlobalShap = Math.max(
    0,
    ...(globalShap?.features || []).map((f) => f.meanAbsoluteShap),
  );
  const benchmarkRows = formatBenchmarkRows(performance);

  return (
    <div className="page-container">
      {/* Filter Toolbar */}
      <div className="chart-card" style={{ marginBottom: '22px', padding: '16px 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', margin: 0 }}>
              Business Intelligence & Global Explainability
            </h2>
            <div style={{ fontSize: '12.5px', color: '#64748b', marginTop: '2px' }}>
              Live PostgreSQL forecast, stock, and procurement analytics · Window: {demand?.period?.label}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {ANALYTICS_RANGES.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setLoading(true);
                  setError(null);
                  setFromDate('');
                  setToDate('');
                  setRange(opt.key);
                }}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: '1px solid',
                  borderColor: !fromDate && !toDate && range === opt.key ? '#2563eb' : '#e2e8f0',
                  background: !fromDate && !toDate && range === opt.key ? '#eff6ff' : '#ffffff',
                  color: !fromDate && !toDate && range === opt.key ? '#1d4ed8' : '#64748b',
                  fontWeight: 700,
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                {opt.label}
              </button>
            ))}
            <button
              type="button"
              onClick={triggerReload}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#334155',
                fontWeight: 600,
                fontSize: '12px',
                cursor: 'pointer',
              }}
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: '10px', alignItems: 'center' }}>
          <select
            aria-label="Analytics store filter"
            value={storeFilter}
            onChange={(e) => applyFilter(setStoreFilter, e.target.value)}
            className="form-select"
            style={{ fontSize: '12.5px', padding: '7px 10px' }}
          >
            <option value="ALL">All Stores</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>{s.id} - {s.name}</option>
            ))}
          </select>

          <select
            aria-label="Analytics category filter"
            value={categoryFilter}
            onChange={(e) => applyFilter(setCategoryFilter, e.target.value)}
            className="form-select"
            style={{ fontSize: '12.5px', padding: '7px 10px' }}
          >
            <option value="ALL">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            aria-label="Trend granularity"
            value={granularity}
            onChange={(e) => applyFilter(setGranularity, e.target.value)}
            className="form-select"
            style={{ fontSize: '12.5px', padding: '7px 10px' }}
          >
            {ANALYTICS_GRANULARITIES.map((g) => (
              <option key={g.key} value={g.key}>Trend: {g.label}</option>
            ))}
          </select>

          <input
            type="date"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => applyFilter(setFromDate, e.target.value)}
            className="form-input"
            style={{ fontSize: '12.5px', padding: '7px 10px' }}
          />
          <input
            type="date"
            aria-label="To date"
            value={toDate}
            onChange={(e) => applyFilter(setToDate, e.target.value)}
            className="form-input"
            style={{ fontSize: '12.5px', padding: '7px 10px' }}
          />
        </div>
      </div>

      {/* Executive Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(215px, 1fr))', gap: '14px', marginBottom: '24px' }}>
        {summaryCards.map((card) => (
          <div
            key={card.title}
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '16px 18px',
              boxShadow: 'var(--shadow-xs)',
            }}
          >
            <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#94a3b8', marginBottom: '6px' }}>
              {card.title}
            </div>
            <div style={{ fontSize: '23px', fontWeight: 800, color: card.color }}>{card.value}</div>
            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>{card.subtitle}</div>
          </div>
        ))}
      </div>

      {/* SECTION 1: LIVE PREDICTED DEMAND ANALYTICS */}
      <div className="section-title" style={{ marginBottom: '14px' }}>
        <div className="section-bar" />
        <span>Predicted Demand Analytics (Model Forecasts — Distinct From Actual Sales)</span>
      </div>

      <div className="dashboard-charts-grid" style={{ marginBottom: '20px' }}>
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Predicted Demand Over Time ({granularity})</div>
              <div className="chart-subtitle">Average forecasted units across persisted prediction runs</div>
            </div>
          </div>
          <LiveDemandTrendChart data={demand?.trend || []} />
        </div>

        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Predicted Demand by Category</div>
              <div className="chart-subtitle">Mean forecasted demand grouped by product category</div>
            </div>
          </div>
          <CategoryDemandBarChart data={demand?.byCategory || []} />
        </div>
      </div>

      {/* Highest & Lowest Predicted-Demand Products + Store Forecast Share */}
      <div className="dashboard-charts-grid" style={{ marginBottom: '24px' }}>
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Product Demand Extremes (Highest & Lowest Forecast)</div>
              <div className="chart-subtitle">Unique SKUs ranked by average persisted predicted demand</div>
            </div>
          </div>
          {topProducts.length === 0 ? (
            <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
              No persisted product forecasts available in this period.
            </div>
          ) : (
            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Tier</th>
                    <th>Product</th>
                    <th style={{ textAlign: 'right' }}>Runs</th>
                    <th style={{ textAlign: 'right' }}>Avg Forecast</th>
                    <th style={{ textAlign: 'right' }}>Latest</th>
                  </tr>
                </thead>
                <tbody>
                  {topProducts.map((p) => (
                    <tr key={`high-${p.productId}`}>
                      <td><span style={{ fontSize: '11px', fontWeight: 700, color: '#059669' }}>Highest</span></td>
                      <td>
                        <Link to={`/products/${p.productId}`} style={{ fontWeight: 700, color: '#0f172a', textDecoration: 'none' }}>
                          {p.productName}
                        </Link>
                        <div style={{ fontSize: '11px', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>{p.productId} · {p.category}</div>
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{p.forecastCount}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{p.avgPredictedDemand} u</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{p.latestPredictedDemand} u</td>
                    </tr>
                  ))}
                  {lowProducts
                    .filter((lp) => !topProducts.some((tp) => tp.productId === lp.productId))
                    .map((p) => (
                      <tr key={`low-${p.productId}`}>
                        <td><span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b' }}>Lowest</span></td>
                        <td>
                          <Link to={`/products/${p.productId}`} style={{ fontWeight: 700, color: '#0f172a', textDecoration: 'none' }}>
                            {p.productName}
                          </Link>
                          <div style={{ fontSize: '11px', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>{p.productId} · {p.category}</div>
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{p.forecastCount}</td>
                        <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{p.avgPredictedDemand} u</td>
                        <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{p.latestPredictedDemand} u</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Store Forecasts + Historical Comparisons */}
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Historical Forecast Evolution (Same Product & Store)</div>
              <div className="chart-subtitle">Compares saved past runs over time (not live what-if simulation)</div>
            </div>
          </div>
          {comparisons.length === 0 ? (
            <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
              Run at least 2 forecasts for the same product–store pair to inspect forecast changes over time.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {comparisons.slice(0, 6).map((cmp) => (
                <div
                  key={`${cmp.productId}::${cmp.storeId}`}
                  style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 14px', background: '#f8fafc' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <strong style={{ fontSize: '13px', color: '#0f172a' }}>
                      {cmp.productName} @ {cmp.storeName}
                    </strong>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '12px',
                        fontWeight: 700,
                        color: cmp.demandDeltaFromPrevious > 0 ? '#2563eb' : cmp.demandDeltaFromPrevious < 0 ? '#dc2626' : '#64748b',
                      }}
                    >
                      Delta: {cmp.demandDeltaFromPrevious > 0 ? '+' : ''}{cmp.demandDeltaFromPrevious} u
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', fontSize: '12px', color: '#475569' }}>
                    {cmp.snapshots.slice(0, 3).map((s) => (
                      <Link
                        key={s.predictionId}
                        to={`/explainability?predictionId=${encodeURIComponent(s.predictionId)}`}
                        style={{
                          padding: '4px 8px',
                          background: '#ffffff',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          textDecoration: 'none',
                          color: '#334155',
                          fontFamily: 'var(--font-mono)',
                        }}
                      >
                        {new Date(s.createdAt).toLocaleDateString()}: {s.predictedDemand}u
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* SECTION 2: LIVE INVENTORY ANALYTICS */}
      <div className="section-title" style={{ marginBottom: '14px' }}>
        <div className="section-bar" />
        <span>Live Store & Category Inventory Analytics</span>
      </div>

      <div className="dashboard-charts-grid" style={{ marginBottom: '24px' }}>
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">On-Hand Inventory by Store</div>
              <div className="chart-subtitle">Live PostgreSQL stock units and open incoming PO deliveries</div>
            </div>
          </div>
          <StoreStockChart data={invStores} />
          <div style={{ marginTop: '10px', fontSize: '11.5px', color: '#64748b' }}>
            {inventory?.valuationNote}
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Inventory Risk Breakdown by Category</div>
              <div className="chart-subtitle">Derived directly from Unified Inventory Intelligence</div>
            </div>
          </div>
          {invCategories.length === 0 ? (
            <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
              No configured inventory positions found.
            </div>
          ) : (
            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th style={{ textAlign: 'right' }}>Pairs</th>
                    <th style={{ textAlign: 'right' }}>On Hand</th>
                    <th style={{ textAlign: 'right' }}>Zero / Low</th>
                    <th style={{ textAlign: 'right' }}>Incoming</th>
                    <th style={{ textAlign: 'right' }}>Remaining Need</th>
                  </tr>
                </thead>
                <tbody>
                  {invCategories.map((c) => (
                    <tr key={c.category}>
                      <td style={{ fontWeight: 700, color: '#0f172a' }}>{c.category}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>{c.positionCount}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, whiteSpace: 'nowrap' }}>{c.totalStockUnits} u</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap', color: c.outOfStockCount + c.lowStockCount > 0 ? '#b91c1c' : '#64748b' }}>
                        {c.outOfStockCount} / {c.lowStockCount}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap', color: '#7c3aed' }}>+{c.incomingUnits} u</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, whiteSpace: 'nowrap', color: c.remainingReplenishmentUnits > 0 ? '#b91c1c' : '#059669' }}>
                        {c.remainingReplenishmentUnits > 0 ? `+${c.remainingReplenishmentUnits} u` : '0 u'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* SECTION 3: PROCUREMENT DECISION & VARIANCE ANALYTICS */}
      <div className="section-title" style={{ marginBottom: '14px' }}>
        <div className="section-bar" />
        <span>Procurement Decision Analytics (Ordered vs ML Recommendation)</span>
      </div>

      <div className="dashboard-charts-grid" style={{ marginBottom: '24px' }}>
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Purchase Order Status & Pipeline</div>
              <div className="chart-subtitle">
                Total Orders: {procSum.totalOrders ?? 0} · Outstanding Incoming: {procSum.totalOutstandingIncomingUnits ?? 0} u
              </div>
            </div>
          </div>
          <ProcurementStatusBarChart data={procurement?.statusDistribution || []} />
        </div>

        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Quantity Variance Analysis (Ordered − ML Recommended)</div>
              <div className="chart-subtitle">
                Positive (+{procSum.positiveVarianceUnits ?? 0} u) vs Negative (−{procSum.negativeVarianceUnits ?? 0} u) deviations reflect operator judgment
              </div>
            </div>
          </div>
          {varianceItems.length === 0 ? (
            <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
              No purchase order items available in this period to measure variance.
            </div>
          ) : (
            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>PO Number</th>
                    <th>Product @ Store</th>
                    <th style={{ textAlign: 'right' }}>ML Rec</th>
                    <th style={{ textAlign: 'right' }}>Ordered</th>
                    <th style={{ textAlign: 'right' }}>Variance</th>
                  </tr>
                </thead>
                <tbody>
                  {varianceItems.slice(0, 10).map((v) => (
                    <tr key={`${v.purchaseOrderId}-${v.productId}`}>
                      <td>
                        <Link to={`/purchase-orders/${v.purchaseOrderId}`} style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#2563eb', textDecoration: 'none' }}>
                          {v.poNumber}
                        </Link>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: '12.5px' }}>{v.productName}</div>
                        <div style={{ fontSize: '11px', color: '#94a3b8' }}>{v.storeId} · {v.status}</div>
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{v.recommendedQuantity} u</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{v.orderedQuantity} u</td>
                      <td
                        style={{
                          textAlign: 'right',
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 700,
                          color: v.variance > 0 ? '#2563eb' : v.variance < 0 ? '#d97706' : '#059669',
                        }}
                      >
                        {v.variance > 0 ? `+${v.variance} u` : `${v.variance} u`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* SECTION 4: GLOBAL SHAP MODEL EXPLAINABILITY */}
      <div className="section-title" style={{ marginBottom: '14px' }}>
        <div className="section-bar" />
        <span>Global Model Explainability (Random Forest Mean |SHAP|)</span>
      </div>

      <div className="chart-card" style={{ marginBottom: '24px' }}>
        <div className="chart-header">
          <div>
            <div className="chart-title">Global Feature Importance Across Held-Out Evaluation Subset</div>
            <div className="chart-subtitle">
              {globalShap?.methodology?.distinctionNote ||
                'Global SHAP reflects overall model drivers across 300 held-out test observations—distinct from local SHAP values stored per prediction.'}
            </div>
          </div>
          <Link to="/explainability" style={{ fontSize: '12.5px', fontWeight: 700, color: '#6d28d9', textDecoration: 'none' }}>
            Inspect Local Prediction SHAP →
          </Link>
        </div>

        {!globalShap?.available || !globalShap?.verified ? (
          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', padding: '14px 18px', borderRadius: '8px', fontSize: '13px' }}>
            {globalShap?.statusMessage || 'Global SHAP importance could not be verified against the active model schema.'}
          </div>
        ) : (
          <>
            <div style={{ fontSize: '12px', color: '#475569', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px 14px', marginBottom: '16px' }}>
              <strong>Verified Methodology:</strong> {globalShap.methodology.model} · {globalShap.methodology.method} ·{' '}
              {globalShap.methodology.scope} ({globalShap.methodology.featureCount} schema features). Note: {globalShap.methodology.approximationNote}. Non-causal correlation only.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {globalFeatures.map((f) => {
                const widthPct = maxGlobalShap > 0 ? (f.meanAbsoluteShap / maxGlobalShap) * 100 : 0;
                return (
                  <div key={f.feature} style={{ display: 'grid', gridTemplateColumns: '42px 220px 1fr 80px', alignItems: 'center', gap: '10px', fontSize: '12.5px' }}>
                    <span style={{ color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>#{f.rank}</span>
                    <span style={{ fontWeight: 600, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.feature}</span>
                    <div style={{ height: '9px', background: '#f1f5f9', borderRadius: '999px', overflow: 'hidden' }}>
                      <div style={{ width: `${widthPct}%`, height: '100%', background: '#6d28d9', borderRadius: '999px' }} />
                    </div>
                    <span style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#334155' }}>
                      {f.meanAbsoluteShap.toFixed(2)} u
                    </span>
                  </div>
                );
              })}
            </div>
            {(globalShap.features || []).length > 15 && (
              <button
                type="button"
                onClick={() => setShowAllGlobalShap((curr) => !curr)}
                style={{
                  marginTop: '14px',
                  padding: '6px 12px',
                  borderRadius: '7px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {showAllGlobalShap ? 'Show Top 15 Features' : `Show All ${globalShap.features.length} Schema Features`}
              </button>
            )}
          </>
        )}
      </div>

      {/* SECTION 5: FORECAST PERFORMANCE & PHASE 1 BENCHMARK */}
      <div className="section-title" style={{ marginBottom: '14px' }}>
        <div className="section-bar" />
        <span>Forecast Performance & Phase 1 Model Benchmark</span>
      </div>

      <div className="chart-card">
        <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e3a8a', padding: '12px 16px', borderRadius: '8px', fontSize: '13px', marginBottom: '18px' }}>
          <strong>Live Operational Accuracy Status:</strong>{' '}
          {performance?.statusMessage ||
            'No realized actual-demand observations are persisted in PostgreSQL yet; predicted demand is never compared against itself or treated as actual sales.'}
        </div>

        <div className="chart-header">
          <div>
            <div className="chart-title">
              {performance?.phase1Benchmark?.label || 'Phase 1 Held-Out Chronological Test Benchmark'}
            </div>
            <div className="chart-subtitle">
              {performance?.phase1Benchmark?.evaluationMethodology}
            </div>
          </div>
        </div>

        {benchmarkRows.length === 0 ? (
          <div style={{ padding: '16px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
            Phase 1 benchmark metrics unavailable.
          </div>
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Model</th>
                  <th style={{ textAlign: 'right' }}>Held-Out MAE</th>
                  <th style={{ textAlign: 'right' }}>Held-Out RMSE</th>
                  <th style={{ textAlign: 'right' }}>Held-Out R²</th>
                  <th>Deployment Status</th>
                </tr>
              </thead>
              <tbody>
                {benchmarkRows.map((m) => (
                  <tr key={m.model}>
                    <td style={{ fontWeight: 700, color: '#0f172a' }}>{m.model}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{m.mae.toFixed(4)}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{m.rmse.toFixed(4)}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{m.r2.toFixed(4)}</td>
                    <td>
                      {m.isActiveModel ? (
                        <span className="badge badge-healthy">Active Production Model</span>
                      ) : (
                        <span style={{ fontSize: '12px', color: '#64748b' }}>Phase 1 Baseline Comparison</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
