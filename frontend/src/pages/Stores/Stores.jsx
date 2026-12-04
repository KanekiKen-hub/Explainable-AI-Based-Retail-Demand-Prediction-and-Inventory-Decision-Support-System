import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const REGIONS = ['All', 'North', 'South', 'East', 'West'];
const REGION_COLORS = {
  North: '#2563eb',
  South: '#0d9488',
  East: '#8b5cf6',
  West: '#f59e0b',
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
  const [inventories, setInventories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [region, setRegion] = useState('All');
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [sortKey, setSortKey] = useState('id');
  const [sortDir, setSortDir] = useState('asc');
  const [reloadTick, setReloadTick] = useState(0);

  const retryLoad = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchStores() {
      const [storeRes, invRes] = await Promise.all([api.getStores(), api.getInventory()]);
      if (cancelled) return;
      if (!storeRes.success) {
        setError(storeRes.error || 'Unable to load store records from database.');
        setLoading(false);
        return;
      }
      setStores(Array.isArray(storeRes.data) ? storeRes.data : []);
      setInventories(invRes.success && Array.isArray(invRes.data) ? invRes.data : []);
      setLoading(false);
    }
    fetchStores();
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const handleSort = (key) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const inventoryByStore = inventories.reduce((acc, item) => {
    const entry = acc[item.storeId] || { count: 0, units: 0 };
    entry.count += 1;
    entry.units += Number(item.currentStock || 0);
    acc[item.storeId] = entry;
    return acc;
  }, {});

  const enrichedStores = stores.map((store) => ({
    ...store,
    configuredSkus: inventoryByStore[store.id]?.count ?? 0,
    totalUnits: inventoryByStore[store.id]?.units ?? 0,
  }));

  const filtered = enrichedStores
    .filter((s) => {
      const matchReg = region === 'All' || s.region === region;
      const q = search.toLowerCase();
      const matchSearch =
        (s.name || '').toLowerCase().includes(q) ||
        (s.id || '').toLowerCase().includes(q) ||
        (s.location || s.city || '').toLowerCase().includes(q);
      return matchReg && matchSearch;
    })
    .sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      if (typeof av === 'boolean' && typeof bv === 'boolean') {
        return sortDir === 'asc' ? Number(av) - Number(bv) : Number(bv) - Number(av);
      }
      return sortDir === 'asc'
        ? String(av ?? '').localeCompare(String(bv ?? ''))
        : String(bv ?? '').localeCompare(String(av ?? ''));
    });

  if (loading) return <LoadingSpinner message="Loading store network data..." />;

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
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ fontWeight: 700, color: '#b91c1c', marginBottom: '4px' }}>
              Failed to Load Stores
            </div>
            <div style={{ fontSize: '13.5px', color: '#64748b' }}>{error}</div>
          </div>
          <button
            type="button"
            onClick={retryLoad}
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

  const activeStores = stores.filter((s) => s.active !== false).length;
  const regionsCovered = new Set(stores.map((s) => s.region)).size;
  const regionCounts = ['North', 'South', 'East', 'West'].map((reg) => ({
    region: reg,
    stores: stores.filter((s) => s.region === reg).length,
    color: REGION_COLORS[reg],
  }));

  return (
    <div className="page-container">
      {/* KPI Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', marginBottom: '24px' }}>
        {[
          { label: 'Total Stores', value: stores.length, unit: 'database locations', color: '#2563eb' },
          { label: 'Active Stores', value: activeStores, unit: 'enabled for forecasting', color: '#10b981' },
          { label: 'Regions Covered', value: regionsCovered, unit: 'territories', color: '#0d9488' },
          { label: 'Configured Inventory', value: inventories.length, unit: 'product-store pairs', color: '#8b5cf6' },
        ].map((stat) => (
          <div
            key={stat.label}
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '16px 18px',
              boxShadow: 'var(--shadow-xs)',
            }}
          >
            <div style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#94a3b8', marginBottom: '6px' }}>
              {stat.label}
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: stat.color }}>{stat.value}</div>
            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>{stat.unit}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px', marginBottom: '24px', alignItems: 'start' }}>
        {/* Left: Table */}
        <div>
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
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                padding: '7px 12px',
                width: '190px',
              }}
            >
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

          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th style={{ cursor: 'pointer' }} onClick={() => handleSort('id')}>
                    Store <SortIcon k="id" sortKey={sortKey} sortDir={sortDir} />
                  </th>
                  <th style={{ cursor: 'pointer' }} onClick={() => handleSort('region')}>
                    Region <SortIcon k="region" sortKey={sortKey} sortDir={sortDir} />
                  </th>
                  <th style={{ cursor: 'pointer', textAlign: 'right' }} onClick={() => handleSort('configuredSkus')}>
                    Configured SKUs <SortIcon k="configuredSkus" sortKey={sortKey} sortDir={sortDir} />
                  </th>
                  <th style={{ cursor: 'pointer', textAlign: 'right' }} onClick={() => handleSort('totalUnits')}>
                    Persisted Units <SortIcon k="totalUnits" sortKey={sortKey} sortDir={sortDir} />
                  </th>
                  <th style={{ cursor: 'pointer' }} onClick={() => handleSort('active')}>
                    Status <SortIcon k="active" sortKey={sortKey} sortDir={sortDir} />
                  </th>
                </tr>
              </thead>
              <tbody>
                {stores.length === 0 ? (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                      No stores found in the database.
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                      No stores match your filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((store) => {
                    const isActive = store.active !== false;
                    return (
                      <tr
                        key={store.id}
                        onClick={() => navigate(`/stores/${store.id}`)}
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                        onMouseLeave={(e) => (e.currentTarget.style.background = '')}
                      >
                        <td>
                          <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '13.5px' }}>{store.name}</div>
                          <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                            <span style={{ fontFamily: 'var(--font-mono)' }}>{store.id}</span>
                            {store.location || store.city ? ` · ${store.location || store.city}` : ''}
                          </div>
                        </td>
                        <td>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 600,
                              padding: '2px 8px',
                              borderRadius: '4px',
                              background: '#f1f5f9',
                              color: '#475569',
                            }}
                          >
                            {store.region}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#0f172a' }}>
                          {store.configuredSkus}
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: '#475569' }}>
                          {store.totalUnits.toLocaleString()} u
                        </td>
                        <td>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '3px 8px',
                              borderRadius: '4px',
                              background: isActive ? '#ecfdf5' : '#f1f5f9',
                              color: isActive ? '#10b981' : '#64748b',
                              border: `1px solid ${isActive ? '#6ee7b7' : '#cbd5e1'}`,
                            }}
                          >
                            {isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Regional Store Count Summary (derived from DB stores) */}
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <div className="chart-title">Store Network by Region</div>
              <div className="chart-subtitle">Live counts from PostgreSQL store catalog</div>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', paddingTop: '6px' }}>
            {regionCounts.map((r) => {
              const pct = stores.length > 0 ? Math.round((r.stores / stores.length) * 100) : 0;
              return (
                <div key={r.region}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px', marginBottom: '5px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <div style={{ width: '8px', height: '8px', borderRadius: '2px', background: r.color }} />
                      <span style={{ color: '#475569', fontWeight: 600 }}>{r.region} Region</span>
                    </div>
                    <span style={{ color: '#0f172a', fontWeight: 700 }}>
                      {r.stores} store{r.stores === 1 ? '' : 's'} ({pct}%)
                    </span>
                  </div>
                  <div style={{ height: '7px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${pct}%`, background: r.color, borderRadius: '4px' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
