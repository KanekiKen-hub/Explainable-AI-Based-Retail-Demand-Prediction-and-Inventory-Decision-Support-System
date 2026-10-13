import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import DemandTrendChart from '../../components/charts/DemandTrendChart';
import CategoryChart from '../../components/charts/CategoryChart';
import SeasonalChart from '../../components/charts/SeasonalChart';
import RegionChart from '../../components/charts/RegionChart';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const PROMOTION_DATA = [
  { label: 'With Promotion', avgDemand: 135, color: '#2563eb' },
  { label: 'Without Promotion', avgDemand: 104, color: '#94a3b8' },
];

const FESTIVAL_DATA = [
  { label: 'Festival Period', avgDemand: 148, color: '#8b5cf6' },
  { label: 'Non-Festival', avgDemand: 96, color: '#94a3b8' },
];

const WEATHER_DATA = [
  { label: 'Sunny', demand: 114 },
  { label: 'Cloudy', demand: 104 },
  { label: 'Rainy', demand: 94 },
  { label: 'Snowy', demand: 88 },
];

function ComparisonBar({ data }) {
  const max = Math.max(...data.map(d => d.avgDemand || d.demand));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {data.map((item, i) => {
        const val = item.avgDemand || item.demand;
        const pct = (val / max) * 100;
        return (
          <div key={i}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>{item.label}</span>
              <span style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a', fontFamily: 'var(--font-mono)' }}>
                {val} <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 400 }}>avg units</span>
              </span>
            </div>
            <div style={{ height: '10px', borderRadius: '6px', background: '#f1f5f9', overflow: 'hidden' }}>
              <div style={{
                width: `${pct}%`,
                height: '100%',
                borderRadius: '6px',
                background: item.color || '#2563eb',
                transition: 'width 0.5s ease',
              }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function Analytics() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      const res = await api.getStats();
      if (res.success) setStats(res.data);
      setLoading(false);
    }
    loadData();
  }, []);

  if (loading) return <LoadingSpinner message="Loading analytics..." />;

  return (
    <div className="page-container">
      {/* Key Insight Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px', marginBottom: '24px' }}>
        {[
          {
            title: 'Promotion Effect',
            value: '+30%',
            desc: 'Average demand lift when promotions are active',
            color: '#2563eb',
            bg: '#eff6ff',
          },
          {
            title: 'Festival Lift',
            value: '+54%',
            desc: 'Peak demand increase during festival periods',
            color: '#8b5cf6',
            bg: '#f5f3ff',
          },
          {
            title: 'Winter Peak',
            value: '142 units',
            desc: 'Highest seasonal average demand (Dec)',
            color: '#0d9488',
            bg: '#f0fdfa',
          },
          {
            title: 'Electronics Lead',
            value: '30%',
            desc: 'Share of total demand by category',
            color: '#f59e0b',
            bg: '#fffbeb',
          },
        ].map((insight) => (
          <div key={insight.title} style={{
            background: insight.bg,
            border: `1px solid ${insight.color}22`,
            borderRadius: '10px',
            padding: '16px 18px',
            borderLeft: `3px solid ${insight.color}`,
          }}>
            <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: insight.color, marginBottom: '6px' }}>
              {insight.title}
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', marginBottom: '4px' }}>{insight.value}</div>
            <div style={{ fontSize: '12px', color: '#64748b', lineHeight: 1.4 }}>{insight.desc}</div>
          </div>
        ))}
      </div>

      {/* Row 1: Trend + Seasonal */}
      <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: '20px', marginBottom: '20px' }}>
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Annual Demand Cycle</div>
              <div className="chart-subtitle">Monthly progression with Q4 holiday ramp-up</div>
            </div>
          </div>
          <DemandTrendChart data={stats?.monthlyTrend} />
        </div>

        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Seasonal Averages</div>
              <div className="chart-subtitle">Winter vs Spring trough variance</div>
            </div>
          </div>
          <SeasonalChart data={stats?.seasonalDemand} />
        </div>
      </div>

      {/* Row 2: Category + Region */}
      <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: '20px', marginBottom: '20px' }}>
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Category Demand Volume</div>
              <div className="chart-subtitle">Comparative distribution across all departments</div>
            </div>
          </div>
          <CategoryChart data={stats?.categoryBreakdown} />
        </div>

        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Regional Share</div>
              <div className="chart-subtitle">Demand by geography</div>
            </div>
          </div>
          <RegionChart data={stats?.regionBreakdown} />
        </div>
      </div>

      {/* Row 3: Promotion + Festival + Weather Comparisons */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '20px', marginBottom: '20px' }}>
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Promotion Impact</div>
              <div className="chart-subtitle">Avg demand with vs without campaigns</div>
            </div>
          </div>
          <ComparisonBar data={PROMOTION_DATA} />
          <div style={{ marginTop: '16px', fontSize: '12px', color: '#64748b', borderTop: '1px solid #f1f5f9', paddingTop: '12px' }}>
            Active promotions boost demand by an average of <strong style={{ color: '#2563eb' }}>+30%</strong> across all categories.
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Festival Effect</div>
              <div className="chart-subtitle">Holiday vs non-holiday period demand</div>
            </div>
          </div>
          <ComparisonBar data={FESTIVAL_DATA} />
          <div style={{ marginTop: '16px', fontSize: '12px', color: '#64748b', borderTop: '1px solid #f1f5f9', paddingTop: '12px' }}>
            Festival periods show <strong style={{ color: '#8b5cf6' }}>+54% uplift</strong>, strongest in Toys and Groceries.
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Weather Sensitivity</div>
              <div className="chart-subtitle">Average demand by weather condition</div>
            </div>
          </div>
          <ComparisonBar data={WEATHER_DATA.map(d => ({ ...d, avgDemand: d.demand, color: '#0d9488' }))} />
          <div style={{ marginTop: '16px', fontSize: '12px', color: '#64748b', borderTop: '1px solid #f1f5f9', paddingTop: '12px' }}>
            Sunny conditions correlate with <strong style={{ color: '#0d9488' }}>+29% demand</strong> vs Snowy conditions.
          </div>
        </div>
      </div>
    </div>
  );
}
