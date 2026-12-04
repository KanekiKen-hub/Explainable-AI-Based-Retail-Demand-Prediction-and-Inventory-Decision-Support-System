import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import KpiCard from '../../components/common/KpiCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import InventoryStatusTable from '../../components/inventory/InventoryStatusTable';
import {
  InventoryDistributionChart,
  ForecastActivityChart,
  CategoryForecastChart,
  PurchaseOrderStatusChart,
} from '../../components/dashboard/DashboardCharts';
import {
  DASHBOARD_RANGES,
  buildDashboardKpis,
  formatLatestPredictionLabel,
} from './dashboardHelpers';

function renderKpiIcon(index) {
  switch (index) {
    case 0:
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
        </svg>
      );
    case 1:
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      );
    case 2:
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
          <polyline points="16 7 22 7 22 13" />
        </svg>
      );
    case 3:
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
        </svg>
      );
    default:
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" />
          <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
        </svg>
      );
  }
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeRange, setActiveRange] = useState('30d');
  const [reloadTick, setReloadTick] = useState(0);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadData() {
      const res = await api.getStats({ range: activeRange });
      if (cancelled) return;
      if (res.success && res.data) {
        setStats(res.data);
        setError(null);
      } else {
        setError(res.error || 'Unable to load live dashboard metrics from the backend.');
      }
      setLoading(false);
    }
    loadData();
    return () => {
      cancelled = true;
    };
  }, [activeRange, reloadTick]);

  const handleRangeChange = (rangeKey) => {
    if (rangeKey === activeRange) return;
    setLoading(true);
    setError(null);
    setActiveRange(rangeKey);
  };

  if (loading) {
    return <LoadingSpinner message="Loading live operational metrics..." />;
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
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '16px',
            marginTop: '24px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: '2px' }}>
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <div>
              <div style={{ fontWeight: 700, color: '#b91c1c', marginBottom: '4px' }}>
                Failed to Load Dashboard
              </div>
              <div style={{ fontSize: '13.5px', color: '#64748b' }}>{error}</div>
            </div>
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

  const kpiCards = buildDashboardKpis(stats);
  const op = stats?.operational || {};
  const fc = stats?.forecasts || {};
  const inv = stats?.inventorySummary || {};
  const inventoryOverview = stats?.inventoryOverview || [];

  return (
    <div className="page-container">
      {/* Toolbar: Live Status Window & Refresh */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '20px',
        }}
      >
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', margin: 0 }}>
            Operational Demand & Stock Overview
          </h2>
          <div style={{ fontSize: '12.5px', color: '#64748b', marginTop: '2px' }}>
            {formatLatestPredictionLabel(fc.latestPredictionAt)} · Active inventory: {op.totalInventoryRecords ?? 0} pairs · Forecast records ({stats?.period?.label}): {fc.totalPredictions ?? 0}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {DASHBOARD_RANGES.map((range) => (
            <button
              key={range.key}
              type="button"
              onClick={() => handleRangeChange(range.key)}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                border: '1px solid',
                borderColor: activeRange === range.key ? '#2563eb' : '#e2e8f0',
                background: activeRange === range.key ? '#eff6ff' : '#ffffff',
                color: activeRange === range.key ? '#1d4ed8' : '#64748b',
                fontWeight: activeRange === range.key ? 700 : 600,
                fontSize: '12px',
                cursor: 'pointer',
              }}
            >
              {range.label}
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
            Refresh
          </button>
        </div>
      </div>

      {/* Live KPI Grid */}
      <div className="kpi-grid" style={{ marginBottom: '26px' }}>
        {kpiCards.map((card, idx) => (
          <KpiCard
            key={card.title}
            title={card.title}
            value={card.value}
            unit={card.unit}
            trend={card.trend}
            trendType={card.trendType}
            color={card.color}
            icon={renderKpiIcon(idx)}
          />
        ))}
      </div>

      {/* Row 1 Charts: Inventory Distribution & Forecast Activity */}
      <div className="dashboard-charts-grid" style={{ marginBottom: '20px' }}>
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Inventory Distribution by Stock Status</div>
              <div className="chart-subtitle">
                Configured inventory across stores ({op.totalUnitsInStock ?? 0} total units; {inv.zeroStockCount ?? 0} zero stock)
              </div>
            </div>
            <Link to="/inventory" style={{ fontSize: '12.5px', color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}>
              Manage Inventory →
            </Link>
          </div>
          <InventoryDistributionChart distribution={inv.distribution || []} />
        </div>

        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Forecast Activity Over Time</div>
              <div className="chart-subtitle">
                Average predicted demand by forecast run date ({stats?.period?.label})
              </div>
            </div>
            <Link to="/forecast" style={{ fontSize: '12.5px', color: '#2563eb', textDecoration: 'none', fontWeight: 600, whiteSpace: 'nowrap', flexShrink: 0 }}>
              Run Forecast →
            </Link>
          </div>
          <ForecastActivityChart data={fc.activityOverTime || []} />
        </div>
      </div>

      {/* Row 2 Charts: Predicted Demand by Category & Open Purchase Orders */}
      <div className="dashboard-charts-grid" style={{ marginBottom: '26px' }}>
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Predicted Demand by Category</div>
              <div className="chart-subtitle">
                Average forecasted units grouped by product category ({fc.totalPredictions ?? 0} predictions)
              </div>
            </div>
          </div>
          <CategoryForecastChart data={fc.demandByCategory || []} />
        </div>

        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Purchase Orders by Status</div>
              <div className="chart-subtitle">
                {op.openPurchaseOrders ?? 0} open POs · {op.totalOutstandingOrderUnits ?? 0} units awaiting receipt
              </div>
            </div>
            <Link to="/purchase-orders" style={{ fontSize: '12.5px', color: '#2563eb', textDecoration: 'none', fontWeight: 600, whiteSpace: 'nowrap', flexShrink: 0 }}>
              Purchase Orders →
            </Link>
          </div>
          <PurchaseOrderStatusChart breakdown={stats?.purchaseOrderBreakdown || []} />
        </div>
      </div>

      {/* Quick Action Bar for Demand Simulation & Replenishment */}
      <div
        style={{
          background: 'linear-gradient(135deg, #090d16 0%, #1e293b 100%)',
          borderRadius: 'var(--radius-md)',
          padding: '20px 24px',
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '26px',
          border: '1px solid #334155',
        }}
      >
        <div>
          <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#60a5fa', marginBottom: '4px' }}>
            Demand Decision Engine
          </div>
          <div style={{ fontSize: '16px', fontWeight: 700 }}>
            Simulate scenario demand and generate replenishment orders
          </div>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <Link to="/forecast" className="btn-primary" style={{ width: 'auto', textDecoration: 'none', padding: '9px 18px', fontSize: '13px' }}>
            Open Forecast Engine
          </Link>
          <Link
            to="/purchase-orders"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '9px 16px',
              borderRadius: '8px',
              border: '1px solid #475569',
              background: 'rgba(255,255,255,0.08)',
              color: '#f8fafc',
              fontSize: '13px',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            Track Purchase Orders
          </Link>
        </div>
      </div>

      {/* Live Inventory & Reorder Overview */}
      <div>
        <div className="section-title" style={{ marginBottom: '16px' }}>
          <div className="section-bar" />
          <span>Inventory Status & Replenishment Overview</span>
          <Link to="/inventory" style={{ marginLeft: 'auto', fontSize: '12.5px', color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}>
            View All Inventory →
          </Link>
        </div>
        <InventoryStatusTable items={inventoryOverview} />
      </div>
    </div>
  );
}
