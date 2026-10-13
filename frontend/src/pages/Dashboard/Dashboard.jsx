import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import KpiCard from '../../components/common/KpiCard';
import DemandTrendChart from '../../components/charts/DemandTrendChart';
import CategoryChart from '../../components/charts/CategoryChart';
import RegionChart from '../../components/charts/RegionChart';
import SeasonalChart from '../../components/charts/SeasonalChart';
import InventoryStatusTable from '../../components/inventory/InventoryStatusTable';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const TIME_RANGES = [
  { label: '30D', active: true },
  { label: '3M', active: false },
  { label: '6M', active: false },
  { label: '1Y', active: false },
];

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeRange, setActiveRange] = useState('30D');

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setError(null);
      const res = await api.getStats();
      if (res.success) {
        setStats(res.data);
      } else {
        setError('Unable to reach the analytics API. Check that the backend is running on port 3001.');
      }
      setLoading(false);
    }
    loadData();
  }, []);

  if (loading) {
    return <LoadingSpinner message="Loading analytics data..." />;
  }

  if (error) {
    return (
      <div className="page-container">
        <div style={{
          background: '#fef2f2',
          border: '1px solid #fecaca',
          borderRadius: '12px',
          padding: '24px',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '16px',
          marginTop: '24px',
        }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: '2px' }}>
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <div>
            <div style={{ fontWeight: 700, color: '#b91c1c', marginBottom: '4px' }}>Backend Connection Failed</div>
            <div style={{ fontSize: '13.5px', color: '#64748b' }}>{error}</div>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '8px', fontFamily: 'var(--font-mono)' }}>
              Run: npm run start:dev (in /backend)
            </div>
          </div>
        </div>
      </div>
    );
  }

  const kpis = stats?.kpis || {};
  const reorderCount = (stats?.inventoryOverview || []).filter(i => i.status === 'REORDER_RECOMMENDED').length;

  return (
    <div className="page-container">

      {/* KPI Cards */}
      <div className="kpi-grid" style={{ marginBottom: '28px' }}>
        <KpiCard
          title="Total Demand (YTD)"
          value={kpis.totalRecords ? (kpis.avgDemand * 12 * kpis.totalStores).toLocaleString() : '94,640'}
          unit="units"
          trend="Across all stores"
          trendType="neutral"
          color="blue"
          icon={
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
            </svg>
          }
        />
        <KpiCard
          title="Avg Daily Demand"
          value={kpis.avgDemand || 104}
          unit="units / store"
          trend="Seasonal peak in Q4"
          trendType="up"
          color="teal"
          icon={
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
              <polyline points="16 7 22 7 22 13" />
            </svg>
          }
        />
        <KpiCard
          title="Avg Inventory Level"
          value={kpis.avgInventory || 301}
          unit="units / SKU"
          trend="Within healthy range"
          trendType="up"
          color="emerald"
          icon={
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
            </svg>
          }
        />
        <KpiCard
          title="Reorder Required"
          value={reorderCount}
          unit="SKUs"
          trend="Action required"
          trendType={reorderCount > 0 ? 'down' : 'up'}
          color={reorderCount > 0 ? 'amber' : 'emerald'}
          icon={
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          }
        />
        <KpiCard
          title="Active Promotions"
          value={`${kpis.activePromotionsPercent || 38}%`}
          trend="Of inventory on promotion"
          trendType="neutral"
          color="purple"
          icon={
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
          }
        />
      </div>

      {/* Demand Trend Chart */}
      <div className="chart-card" style={{ marginBottom: '20px' }}>
        <div className="chart-header">
          <div>
            <div className="chart-title">Demand Over Time</div>
            <div className="chart-subtitle">Monthly aggregate across all stores and categories</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {TIME_RANGES.map((range) => (
              <button
                key={range.label}
                onClick={() => setActiveRange(range.label)}
                disabled={!range.active && range.label !== '30D'}
                style={{
                  padding: '5px 12px',
                  borderRadius: '6px',
                  border: '1px solid',
                  borderColor: activeRange === range.label ? '#2563eb' : '#e2e8f0',
                  background: activeRange === range.label ? '#eff6ff' : '#ffffff',
                  color: activeRange === range.label ? '#1d4ed8' : !range.active && range.label !== '30D' ? '#cbd5e1' : '#64748b',
                  fontWeight: 600,
                  fontSize: '12px',
                  cursor: !range.active && range.label !== '30D' ? 'default' : 'pointer',
                }}
              >
                {range.label}
              </button>
            ))}
            <Link to="/analytics" style={{ fontSize: '12.5px', color: '#2563eb', textDecoration: 'none', fontWeight: 600, marginLeft: '8px' }}>
              Full Analytics →
            </Link>
          </div>
        </div>
        <DemandTrendChart data={stats?.monthlyTrend} />
      </div>

      {/* Secondary Charts Row */}
      <div className="dashboard-charts-grid" style={{ marginBottom: '20px' }}>
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Category Demand Distribution</div>
              <div className="chart-subtitle">Electronics and Clothing lead unit velocity</div>
            </div>
          </div>
          <CategoryChart data={stats?.categoryBreakdown} />
        </div>

        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Regional Demand Share</div>
              <div className="chart-subtitle">North region accounts for 35% of total demand</div>
            </div>
          </div>
          <RegionChart data={stats?.regionBreakdown} />
        </div>
      </div>

      {/* Seasonal Chart + CTA */}
      <div className="dashboard-charts-grid" style={{ marginBottom: '28px' }}>
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Seasonal Demand Pattern</div>
              <div className="chart-subtitle">Winter peaks at 142 units avg vs Spring trough of 98</div>
            </div>
          </div>
          <SeasonalChart data={stats?.seasonalDemand} />
        </div>

        <div style={{
          background: 'linear-gradient(135deg, #090d16 0%, #1e293b 100%)',
          borderRadius: 'var(--radius-md)',
          padding: '28px',
          color: '#ffffff',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          border: '1px solid #334155',
          position: 'relative',
          overflow: 'hidden',
        }}>
          <div style={{
            position: 'absolute',
            top: '-30%',
            right: '-10%',
            width: '220px',
            height: '220px',
            background: 'radial-gradient(circle, rgba(37, 99, 235, 0.25) 0%, transparent 70%)',
            borderRadius: '50%',
            pointerEvents: 'none',
          }} />
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#60a5fa', marginBottom: '10px' }}>
              Demand Simulation
            </div>
            <h3 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '10px', lineHeight: 1.3 }}>
              Run a scenario forecast
            </h3>
            <p style={{ fontSize: '13px', color: '#94a3b8', lineHeight: 1.6, marginBottom: '20px' }}>
              Configure store, product, pricing and seasonal variables to simulate demand and generate an automated reorder recommendation.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px', position: 'relative', zIndex: 1 }}>
            <Link to="/forecast" className="btn-primary" style={{ width: 'auto', textDecoration: 'none', padding: '10px 20px', fontSize: '13.5px' }}>
              Open Forecast Engine
            </Link>
          </div>
        </div>
      </div>

      {/* Inventory Status Table */}
      <div>
        <div className="section-title" style={{ marginBottom: '16px' }}>
          <div className="section-bar" />
          <span>Inventory Status & Reorder Decisions</span>
          <Link to="/inventory" style={{ marginLeft: 'auto', fontSize: '12.5px', color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}>
            View All →
          </Link>
        </div>
        <InventoryStatusTable items={stats?.inventoryOverview || []} />
      </div>
    </div>
  );
}
