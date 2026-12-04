import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const CATEGORY_COLORS = {
  Electronics: '#2563eb',
  Clothing: '#8b5cf6',
  Groceries: '#10b981',
  Toys: '#f59e0b',
  Furniture: '#0d9488',
};

const CATEGORIES = ['All', 'Electronics', 'Clothing', 'Groceries', 'Toys', 'Furniture'];

function StatCard({ label, value, unit, color, icon }) {
  return (
    <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px 20px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
        <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#94a3b8' }}>{label}</div>
        <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: `${color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', color }}>{icon}</div>
      </div>
      <div style={{ fontSize: '24px', fontWeight: 800, color, lineHeight: 1 }}>{value}</div>
      {unit && <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>{unit}</div>}
    </div>
  );
}

export default function StoreDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [store, setStore] = useState(null);
  const [inventories, setInventories] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [catFilter, setCatFilter] = useState('All');
  const [productSearch, setProductSearch] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const retryLoad = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchStoreDetail() {
      const storeRes = await api.getStoreById(id);
      if (cancelled) return;
      if (!storeRes.success || !storeRes.data) {
        setError(storeRes.error || 'Store not found.');
        setLoading(false);
        return;
      }
      setStore(storeRes.data);

      const [invRes, histRes] = await Promise.all([
        api.getInventoryByStore(id),
        api.getPredictionHistory({ storeId: id, limit: 10 }),
      ]);
      if (cancelled) return;
      setInventories(invRes.success && Array.isArray(invRes.data) ? invRes.data : []);
      setHistory(histRes.success ? histRes.data?.items || [] : []);
      setLoading(false);
    }
    fetchStoreDetail();
    return () => {
      cancelled = true;
    };
  }, [id, reloadTick]);

  if (loading) return <LoadingSpinner message={`Loading store ${id}...`} />;

  if (error || !store) {
    return (
      <div className="page-container">
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', padding: '24px', marginTop: '24px' }}>
          <div style={{ fontWeight: 700, color: '#b91c1c' }}>Store Unavailable</div>
          <div style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>{error || `No store with ID ${id} exists.`}</div>
          <div style={{ display: 'flex', gap: '12px', marginTop: '14px', alignItems: 'center' }}>
            <button
              type="button"
              onClick={retryLoad}
              style={{
                padding: '6px 14px',
                borderRadius: '6px',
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
            <Link to="/stores" style={{ color: '#2563eb', fontWeight: 600, fontSize: '13px' }}>
              Back to Stores
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const filteredInventories = inventories.filter((inv) => {
    const category = inv.product?.category || '';
    const name = inv.product?.name || '';
    const matchCat = catFilter === 'All' || category === catFilter;
    const matchSearch =
      productSearch === '' ||
      name.toLowerCase().includes(productSearch.toLowerCase()) ||
      inv.productId.toLowerCase().includes(productSearch.toLowerCase());
    return matchCat && matchSearch;
  });

  const totalUnits = inventories.reduce((sum, inv) => sum + Number(inv.currentStock || 0), 0);
  const belowReorderCount = inventories.filter(
    (inv) => inv.reorderLevel !== null && inv.reorderLevel !== undefined && inv.currentStock <= inv.reorderLevel,
  ).length;
  const isActive = store.active !== false;

  return (
    <div className="page-container">
      {/* Breadcrumb */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', fontSize: '13px', color: '#94a3b8' }}>
        <Link to="/stores" style={{ color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}>Stores</Link>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 18 6-6-6-6" /></svg>
        <span style={{ color: '#475569', fontWeight: 500 }}>{store.name}</span>
      </div>

      {/* Hero Header */}
      <div style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', borderRadius: '14px', padding: '28px 32px', marginBottom: '24px', border: '1px solid #334155', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '20px', background: '#2563eb25', color: '#60a5fa', border: '1px solid #2563eb40' }}>
                {store.region} Region
              </span>
              <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '20px', background: '#ffffff18', color: isActive ? '#34d399' : '#94a3b8', border: '1px solid rgba(255,255,255,0.2)' }}>
                {isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
            <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#f8fafc', margin: 0, letterSpacing: '-0.02em' }}>{store.name}</h2>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
              <span style={{ fontFamily: 'var(--font-mono)' }}>{store.id}</span>
              {store.location || store.city ? ` · ${store.location || store.city}` : ''}
            </div>
          </div>
          <button
            onClick={() => navigate('/stores')}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', borderRadius: '8px', border: '1px solid #334155', background: 'rgba(255,255,255,0.06)', color: '#94a3b8', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 18-6-6 6-6" /></svg>
            Back
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '14px', marginBottom: '24px' }}>
        <StatCard
          label="Configured SKUs"
          value={inventories.length}
          unit="inventory pairs in DB"
          color="#2563eb"
          icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="3" width="20" height="14" rx="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" /></svg>}
        />
        <StatCard
          label="Total Units On Hand"
          value={totalUnits.toLocaleString()}
          unit="persisted stock units"
          color="#0d9488"
          icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /></svg>}
        />
        <StatCard
          label="Below Reorder Level"
          value={belowReorderCount}
          unit="configured thresholds"
          color={belowReorderCount > 0 ? '#ef4444' : '#10b981'}
          icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /></svg>}
        />
        <StatCard
          label="Recent Forecasts"
          value={history.length}
          unit="persisted predictions"
          color="#8b5cf6"
          icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17" /></svg>}
        />
      </div>

      {/* Configured Inventory at this Store */}
      <div style={{ marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '4px', height: '18px', background: '#2563eb', borderRadius: '2px' }} />
            <span style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>Configured Inventory at this Store</span>
            <span style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 500 }}>{filteredInventories.length} of {inventories.length} items</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '7px 12px', width: '200px' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
            <input
              type="text"
              placeholder="Search products..."
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '13px', color: '#0f172a', width: '100%' }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '14px' }}>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCatFilter(cat)}
              style={{
                padding: '5px 13px',
                borderRadius: '20px',
                border: '1px solid',
                borderColor: catFilter === cat ? '#2563eb' : '#e2e8f0',
                backgroundColor: catFilter === cat ? '#eff6ff' : '#ffffff',
                color: catFilter === cat ? '#1d4ed8' : '#64748b',
                fontWeight: catFilter === cat ? 700 : 500,
                fontSize: '12px',
                cursor: 'pointer',
              }}
            >
              {cat}
              {cat !== 'All' && (
                <span style={{ marginLeft: '4px', opacity: 0.7 }}>
                  ({inventories.filter((inv) => inv.product?.category === cat).length})
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th style={{ textAlign: 'right' }}>Current Stock</th>
                <th style={{ textAlign: 'right' }}>Reorder Level</th>
                <th style={{ textAlign: 'right' }}>Safety Stock</th>
                <th>Last Updated</th>
              </tr>
            </thead>
            <tbody>
              {inventories.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                    No inventory records configured for this store yet.
                  </td>
                </tr>
              ) : filteredInventories.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                    No products match your filters.
                  </td>
                </tr>
              ) : (
                filteredInventories.map((inv) => {
                  const category = inv.product?.category || '—';
                  const catColor = CATEGORY_COLORS[category] || '#64748b';
                  return (
                    <tr
                      key={inv.id}
                      onClick={() => navigate(`/products/${inv.productId}`)}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = '')}
                    >
                      <td>
                        <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '13px' }}>{inv.product?.name || inv.productId}</div>
                        <div style={{ fontSize: '11px', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>{inv.productId}</div>
                      </td>
                      <td>
                        <span style={{ fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '4px', background: `${catColor}15`, color: catColor }}>
                          {category}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#0f172a' }}>
                        {inv.currentStock} u
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: '#475569' }}>
                        {inv.reorderLevel ?? '—'}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: '#475569' }}>
                        {inv.safetyStock ?? '20 (fallback)'}
                      </td>
                      <td style={{ fontSize: '12px', color: '#64748b' }}>
                        {new Date(inv.lastUpdatedAt).toLocaleString()}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Store Prediction History */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '22px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
        <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', marginBottom: '12px' }}>
          Recent Forecasts at this Store
        </div>
        {history.length === 0 ? (
          <div style={{ padding: '20px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
            No persisted forecasts recorded for this store yet.
          </div>
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Forecast Date</th>
                  <th>Product</th>
                  <th style={{ textAlign: 'right' }}>Predicted Demand</th>
                  <th style={{ textAlign: 'right' }}>Stock</th>
                  <th style={{ textAlign: 'right' }}>Recommended Order</th>
                  <th style={{ textAlign: 'right' }}>Explainability</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr key={item.id}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '12.5px' }}>{String(item.forecastDate).slice(0, 10)}</td>
                    <td>{item.product?.name || item.productId}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{item.predictedDemand} u</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{item.currentInventory} u</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                      {item.recommendedOrderQty > 0 ? `+${item.recommendedOrderQty} u` : '0 u'}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <Link
                        to={`/explainability?predictionId=${encodeURIComponent(item.id)}`}
                        style={{
                          fontSize: '11.5px',
                          fontWeight: 700,
                          color: item.hasExplanation ? '#6d28d9' : '#64748b',
                          textDecoration: 'none',
                        }}
                      >
                        {item.hasExplanation ? 'View SHAP →' : 'Details →'}
                      </Link>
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
