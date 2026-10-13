import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const TYPE_LABELS = {
  FLAGSHIP:    { label: 'Flagship',    color: '#2563eb', bg: '#eff6ff' },
  MALL:        { label: 'Mall',        color: '#0d9488', bg: '#f0fdfa' },
  OUTLET:      { label: 'Outlet',      color: '#8b5cf6', bg: '#f5f3ff' },
  HYPERMARKET: { label: 'Hypermarket', color: '#f59e0b', bg: '#fffbeb' },
  BUSINESS:    { label: 'Business',    color: '#64748b', bg: '#f1f5f9' },
};

const STATUS_LABELS = {
  PEAK:         { label: 'Peak Period',  color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
  NORMAL:       { label: 'Normal',       color: '#10b981', bg: '#ecfdf5', border: '#6ee7b7' },
  BELOW_TARGET: { label: 'Below Target', color: '#ef4444', bg: '#fef2f2', border: '#fca5a5' },
};

const PRODUCT_STATUS = {
  HIGH_VELOCITY: { label: 'High Velocity', color: '#10b981', bg: '#ecfdf5', border: '#6ee7b7' },
  NORMAL:        { label: 'Normal',        color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
  SLOW_MOVING:   { label: 'Slow Moving',   color: '#64748b', bg: '#f1f5f9', border: '#cbd5e1' },
};

const CATEGORY_COLORS = {
  Electronics: '#2563eb',
  Clothing:    '#8b5cf6',
  Groceries:   '#10b981',
  Toys:        '#f59e0b',
  Furniture:   '#0d9488',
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
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [catFilter, setCatFilter] = useState('All');
  const [productSearch, setProductSearch] = useState('');

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setError(null);

      // Load store (fallback: find in list)
      let storeRes = await api.getStores();
      if (storeRes.success) {
        const found = storeRes.data.find(s => s.id === id);
        if (found) setStore(found);
        else setError('Store not found.');
      } else {
        setError('Could not load store data.');
      }

      // Load all products (every store carries all products)
      const prodRes = await api.getProducts();
      if (prodRes.success) setProducts(prodRes.data);

      setLoading(false);
    }
    loadData();
  }, [id]);

  if (loading) return <LoadingSpinner message={`Loading store ${id}...`} />;

  if (error || !store) {
    return (
      <div className="page-container">
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', padding: '24px', marginTop: '24px' }}>
          <div style={{ fontWeight: 700, color: '#b91c1c' }}>Store Not Found</div>
          <div style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>No store with ID <code>{id}</code> exists.</div>
          <Link to="/stores" style={{ display: 'inline-block', marginTop: '14px', color: '#2563eb', fontWeight: 600, fontSize: '13px' }}>Back to Stores</Link>
        </div>
      </div>
    );
  }

  const ty  = TYPE_LABELS[store.type]   || TYPE_LABELS.BUSINESS;
  const st  = STATUS_LABELS[store.status] || STATUS_LABELS.NORMAL;
  const typeColor = ty.color;

  const filteredProducts = products.filter(p => {
    const matchCat    = catFilter === 'All' || p.category === catFilter;
    const matchSearch = productSearch === '' ||
      p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.id.toLowerCase().includes(productSearch.toLowerCase());
    return matchCat && matchSearch;
  });

  const fulfillmentColor =
    store.stockFulfillmentRate >= 90 ? '#10b981' :
    store.stockFulfillmentRate >= 80 ? '#f59e0b' : '#ef4444';

  return (
    <div className="page-container">

      {/* Breadcrumb */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', fontSize: '13px', color: '#94a3b8' }}>
        <Link to="/stores" style={{ color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}>Stores</Link>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 18 6-6-6-6"/></svg>
        <span style={{ color: '#475569', fontWeight: 500 }}>{store.name}</span>
      </div>

      {/* Hero Header */}
      <div style={{
        background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
        borderRadius: '14px', padding: '28px 32px', marginBottom: '24px',
        border: '1px solid #334155', position: 'relative', overflow: 'hidden',
      }}>
        <div style={{ position: 'absolute', top: '-40%', right: '-5%', width: '260px', height: '260px', background: `radial-gradient(circle, ${typeColor}30 0%, transparent 70%)`, borderRadius: '50%', pointerEvents: 'none' }} />
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '20px', background: `${typeColor}25`, color: typeColor, border: `1px solid ${typeColor}40` }}>{ty.label}</span>
              <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '20px', background: '#ffffff18', color: st.color, border: `1px solid ${st.border}50` }}>{st.label}</span>
              <span style={{ fontSize: '11px', padding: '3px 10px', borderRadius: '20px', background: '#ffffff10', color: '#94a3b8' }}>{store.region} Region</span>
            </div>
            <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#f8fafc', margin: 0, letterSpacing: '-0.02em' }}>{store.name}</h2>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>
              <span style={{ fontFamily: 'var(--font-mono)' }}>{store.id}</span>
              <span style={{ margin: '0 8px' }}>·</span>
              {store.city}
            </div>
          </div>
          <button onClick={() => navigate('/stores')} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', borderRadius: '8px', border: '1px solid #334155', background: 'rgba(255,255,255,0.06)', color: '#94a3b8', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 18-6-6 6-6"/></svg>
            Back
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '14px', marginBottom: '24px' }}>
        <StatCard label="Avg Daily Demand" value={store.avgDailyDemand} unit="units / day" color="#2563eb"
          icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/></svg>}
        />
        <StatCard label="Avg Inventory" value={store.avgInventory} unit="units on hand" color="#0d9488"
          icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/></svg>}
        />
        <StatCard label="Fulfillment Rate" value={`${store.stockFulfillmentRate}%`} unit="stock availability" color={fulfillmentColor}
          icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>}
        />
        <StatCard label="Active SKUs" value={`${store.activeSkus} / ${store.totalProducts}`} unit="products active" color="#8b5cf6"
          icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>}
        />
        <StatCard label="Reorder Alerts" value={store.reorderAlerts} unit={store.reorderAlerts > 0 ? 'need attention' : 'all clear'} color={store.reorderAlerts > 0 ? '#ef4444' : '#10b981'}
          icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>}
        />
        <StatCard label="Promo Coverage" value={`${store.promotionCoverage}%`} unit="on promotion" color="#f59e0b"
          icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>}
        />
      </div>

      {/* Fulfillment bar */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '20px 24px', marginBottom: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
          <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>Stock Fulfillment Rate</div>
          <div style={{ fontSize: '20px', fontWeight: 800, color: fulfillmentColor }}>{store.stockFulfillmentRate}%</div>
        </div>
        <div style={{ height: '10px', background: '#f1f5f9', borderRadius: '6px', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${store.stockFulfillmentRate}%`, background: fulfillmentColor, borderRadius: '6px', transition: 'width 0.6s ease' }} />
        </div>
        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '8px' }}>
          {store.stockFulfillmentRate >= 90 ? '✓ Excellent — stock levels meeting demand' :
           store.stockFulfillmentRate >= 80 ? '⚠ Moderate — some SKUs running low' :
           '✗ Low — immediate reorder recommended'}
          {' · '}Region demand share: <strong style={{ color: '#2563eb' }}>{store.regionDemandShare}%</strong>
        </div>
      </div>

      {/* Products Section */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '4px', height: '18px', background: '#2563eb', borderRadius: '2px' }} />
            <span style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>Products at this Store</span>
            <span style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 500 }}>{filteredProducts.length} of {products.length} SKUs</span>
          </div>
          {/* Search */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '7px 12px', width: '200px' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
            <input
              type="text"
              placeholder="Search products..."
              value={productSearch}
              onChange={e => setProductSearch(e.target.value)}
              style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '13px', color: '#0f172a', width: '100%' }}
            />
          </div>
        </div>

        {/* Category Filter Pills */}
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '14px' }}>
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => setCatFilter(cat)}
              style={{
                padding: '5px 13px', borderRadius: '20px', border: '1px solid',
                borderColor: catFilter === cat ? '#2563eb' : '#e2e8f0',
                backgroundColor: catFilter === cat ? '#eff6ff' : '#ffffff',
                color: catFilter === cat ? '#1d4ed8' : '#64748b',
                fontWeight: catFilter === cat ? 700 : 500,
                fontSize: '12px', cursor: 'pointer',
              }}
            >
              {cat}
              {cat !== 'All' && (
                <span style={{ marginLeft: '4px', opacity: 0.7 }}>
                  ({products.filter(p => p.category === cat).length})
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Products Table */}
        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th style={{ textAlign: 'right' }}>Avg Demand</th>
                <th style={{ textAlign: 'right' }}>Avg Inventory</th>
                <th style={{ textAlign: 'right' }}>Price</th>
                <th style={{ textAlign: 'right' }}>Competitor</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                    No products match your filters.
                  </td>
                </tr>
              ) : (
                filteredProducts.map(p => {
                  const pst = PRODUCT_STATUS[p.status] || PRODUCT_STATUS.NORMAL;
                  const catColor = CATEGORY_COLORS[p.category] || '#64748b';
                  const priceDiff = p.defaultPrice - p.competitorPrice;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => navigate(`/products/${p.id}`)}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                      onMouseLeave={e => e.currentTarget.style.background = ''}
                    >
                      <td>
                        <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '13px' }}>{p.name}</div>
                        <div style={{ fontSize: '11px', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>{p.id}</div>
                      </td>
                      <td>
                        <span style={{ fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '4px', background: `${catColor}15`, color: catColor }}>
                          {p.category}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#0f172a' }}>{p.avgDemand}</span>
                        <span style={{ fontSize: '11px', color: '#94a3b8', marginLeft: '3px' }}>u</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <span style={{ fontFamily: 'var(--font-mono)', color: '#475569' }}>{p.avgInventory}</span>
                        <span style={{ fontSize: '11px', color: '#94a3b8', marginLeft: '3px' }}>u</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#0f172a' }}>${Number(p.defaultPrice).toLocaleString()}</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <span style={{ fontSize: '12px', fontWeight: 600, color: priceDiff <= 0 ? '#10b981' : '#ef4444' }}>
                          {priceDiff <= 0 ? `$${Math.abs(priceDiff).toFixed(2)} under` : `$${priceDiff.toFixed(2)} above`}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 8px', borderRadius: '4px', background: pst.bg, color: pst.color, border: `1px solid ${pst.border}` }}>
                          {pst.label}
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
    </div>
  );
}
