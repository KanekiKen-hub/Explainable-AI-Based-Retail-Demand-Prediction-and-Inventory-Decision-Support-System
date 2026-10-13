import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import RegionChart from '../../components/charts/RegionChart';

const REGIONS = ['All', 'North', 'South', 'East', 'West'];
const TYPE_LABELS = {
  FLAGSHIP: { label: 'Flagship', color: '#2563eb', bg: '#eff6ff' },
  MALL: { label: 'Mall', color: '#0d9488', bg: '#f0fdfa' },
  OUTLET: { label: 'Outlet', color: '#8b5cf6', bg: '#f5f3ff' },
  HYPERMARKET: { label: 'Hypermarket', color: '#f59e0b', bg: '#fffbeb' },
  BUSINESS: { label: 'Business', color: '#64748b', bg: '#f1f5f9' },
};
const STATUS_LABELS = {
  PEAK: { label: 'Peak Period', color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
  NORMAL: { label: 'Normal', color: '#10b981', bg: '#ecfdf5', border: '#6ee7b7' },
  BELOW_TARGET: { label: 'Below Target', color: '#ef4444', bg: '#fef2f2', border: '#fca5a5' },
};

function SortIcon({ k, sortKey, sortDir }) {
  return (
    <span style={{ marginLeft: '4px', opacity: sortKey === k ? 1 : 0.3, fontSize: '11px' }}>
      {sortKey === k ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}
    </span>
  );
}

export default function Stores() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [stores, setStores] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [region, setRegion] = useState('All');
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [sortKey, setSortKey] = useState('avgDailyDemand');
  const [sortDir, setSortDir] = useState('desc');

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      const [storeRes, statsRes] = await Promise.all([api.getStores(), api.getStats()]);
      if (storeRes.success) setStores(storeRes.data);
      if (statsRes.success) setStats(statsRes.data);
      setLoading(false);
    }
    loadData();
  }, []);

  const handleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
  };

  const filtered = stores
    .filter(s => {
      const matchReg = region === 'All' || s.region === region;
      const matchSearch =
        s.name.toLowerCase().includes(search.toLowerCase()) ||
        s.id.toLowerCase().includes(search.toLowerCase()) ||
        s.city.toLowerCase().includes(search.toLowerCase());
      return matchReg && matchSearch;
    })
    .sort((a, b) => {
      const av = a[sortKey], bv = b[sortKey];
      if (typeof av === 'number') return sortDir === 'asc' ? av - bv : bv - av;
      return sortDir === 'asc' ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
    });

  if (loading) return <LoadingSpinner message="Loading store network data..." />;

  const totalAlerts = stores.reduce((s, st) => s + st.reorderAlerts, 0);
  const avgFulfillment = stores.length > 0
    ? Math.round(stores.reduce((s, st) => s + st.stockFulfillmentRate, 0) / stores.length)
    : 0;

  return (
    <div className="page-container">
      {/* KPI Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', marginBottom: '24px' }}>
        {[
          { label: 'Total Stores', value: stores.length, unit: 'locations', color: '#2563eb' },
          { label: 'Regions Covered', value: 4, unit: 'territories', color: '#0d9488' },
          { label: 'Avg Fulfillment', value: `${avgFulfillment}%`, unit: 'stock availability', color: '#10b981' },
          { label: 'Reorder Alerts', value: totalAlerts, unit: 'across network', color: totalAlerts > 0 ? '#ef4444' : '#10b981' },
        ].map((stat) => (
          <div key={stat.label} style={{
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '10px',
            padding: '16px 18px',
            boxShadow: 'var(--shadow-xs)',
          }}>
            <div style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#94a3b8', marginBottom: '6px' }}>{stat.label}</div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: stat.color }}>{stat.value}</div>
            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>{stat.unit}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px', marginBottom: '24px', alignItems: 'start' }}>
        {/* Left: Table */}
        <div>
          {/* Toolbar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', gap: '12px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '6px' }}>
              {REGIONS.map((r) => (
                <button
                  key={r}
                  onClick={() => setRegion(r)}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '20px',
                    border: '1px solid',
                    borderColor: region === r ? '#2563eb' : '#e2e8f0',
                    backgroundColor: region === r ? '#eff6ff' : '#ffffff',
                    color: region === r ? '#1d4ed8' : '#64748b',
                    fontWeight: region === r ? 700 : 500,
                    fontSize: '12px',
                    cursor: 'pointer',
                  }}
                >
                  {r}
                </button>
              ))}
            </div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '7px 12px',
              width: '190px',
            }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
              </svg>
              <input
                type="text"
                placeholder="Search stores..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '13px', color: '#0f172a', width: '100%' }}
              />
            </div>
          </div>

          {/* Table */}
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th style={{ cursor: 'pointer' }} onClick={() => handleSort('id')}>Store <SortIcon k="id" sortKey={sortKey} sortDir={sortDir} /></th>
                  <th>Region</th>
                  <th style={{ cursor: 'pointer', textAlign: 'right' }} onClick={() => handleSort('avgDailyDemand')}>
                    Avg Demand <SortIcon k="avgDailyDemand" sortKey={sortKey} sortDir={sortDir} />
                  </th>
                  <th style={{ cursor: 'pointer', textAlign: 'right' }} onClick={() => handleSort('stockFulfillmentRate')}>
                    Fulfillment <SortIcon k="stockFulfillmentRate" sortKey={sortKey} sortDir={sortDir} />
                  </th>
                  <th style={{ textAlign: 'right' }}>Alerts</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((store) => {
                  const st = STATUS_LABELS[store.status];
                  const ty = TYPE_LABELS[store.type];
                  return (
                    <tr
                    key={store.id}
                    onClick={() => navigate(`/stores/${store.id}`)}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                    onMouseLeave={e => e.currentTarget.style.background = ''}
                  >
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div>
                            <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '13.5px' }}>{store.name}</div>
                            <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                              {store.id} · {store.city}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span style={{
                          fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '4px',
                          background: '#f1f5f9', color: '#475569',
                        }}>
                          {store.region}
                        </span>
                        <span style={{
                          marginLeft: '6px', fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '4px',
                          background: ty.bg, color: ty.color,
                        }}>
                          {ty.label}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#0f172a' }}>{store.avgDailyDemand}</span>
                        <span style={{ fontSize: '11px', color: '#94a3b8', marginLeft: '3px' }}>u/day</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <span style={{
                          fontFamily: 'var(--font-mono)', fontWeight: 700,
                          color: store.stockFulfillmentRate >= 90 ? '#10b981' : store.stockFulfillmentRate >= 80 ? '#f59e0b' : '#ef4444',
                        }}>
                          {store.stockFulfillmentRate}%
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {store.reorderAlerts > 0 ? (
                          <span style={{
                            fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '13px',
                            color: '#ef4444',
                          }}>
                            {store.reorderAlerts}
                          </span>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '12px' }}>—</span>
                        )}
                      </td>
                      <td>
                        <span style={{
                          fontSize: '11px', fontWeight: 700, padding: '3px 8px', borderRadius: '4px',
                          background: st.bg, color: st.color, border: `1px solid ${st.border}`,
                        }}>
                          {st.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Region Chart */}
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Regional Volume Split</div>
              <div className="chart-subtitle">Demand share by geography</div>
            </div>
          </div>
          <RegionChart data={stats?.regionBreakdown} />
          {/* Store count by region */}
          <div style={{ marginTop: '16px', borderTop: '1px solid #f1f5f9', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {[
              { region: 'North', stores: 2, color: '#2563eb' },
              { region: 'South', stores: 1, color: '#0d9488' },
              { region: 'East', stores: 1, color: '#8b5cf6' },
              { region: 'West', stores: 1, color: '#f59e0b' },
            ].map(r => (
              <div key={r.region} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '2px', background: r.color }} />
                  <span style={{ color: '#475569', fontWeight: 500 }}>{r.region} Region</span>
                </div>
                <span style={{ color: '#0f172a', fontWeight: 700 }}>{r.stores} store{r.stores > 1 ? 's' : ''}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
