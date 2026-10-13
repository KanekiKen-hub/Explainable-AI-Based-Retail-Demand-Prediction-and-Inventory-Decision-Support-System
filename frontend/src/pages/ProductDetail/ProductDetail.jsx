import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const STATUS_LABELS = {
  HIGH_VELOCITY: { label: 'High Velocity', color: '#10b981', bg: '#ecfdf5', border: '#6ee7b7' },
  NORMAL:        { label: 'Normal',        color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
  SLOW_MOVING:   { label: 'Slow Moving',   color: '#64748b', bg: '#f1f5f9', border: '#cbd5e1' },
};

const CATEGORY_COLORS = {
  Electronics: '#2563eb', Clothing: '#8b5cf6', Groceries: '#10b981',
  Toys: '#f59e0b', Furniture: '#0d9488',
};

const STORE_COLORS = ['#2563eb', '#0d9488', '#8b5cf6', '#f59e0b', '#10b981'];

const TYPE_LABELS = {
  FLAGSHIP:    { label: 'Flagship',    color: '#2563eb' },
  MALL:        { label: 'Mall',        color: '#0d9488' },
  OUTLET:      { label: 'Outlet',      color: '#8b5cf6' },
  HYPERMARKET: { label: 'Hypermarket', color: '#f59e0b' },
  BUSINESS:    { label: 'Business',    color: '#64748b' },
};

function StatCard({ label, value, unit, color, icon }) {
  return (
    <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
        <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#94a3b8' }}>{label}</div>
        <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: color + '18', display: 'flex', alignItems: 'center', justifyContent: 'center', color }}>{icon}</div>
      </div>
      <div style={{ fontSize: '26px', fontWeight: 800, color, lineHeight: 1 }}>{value}</div>
      {unit && <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>{unit}</div>}
    </div>
  );
}

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setError(null);
      const [prodRes, storeRes] = await Promise.all([api.getProducts(), api.getStores()]);
      if (prodRes.success) {
        const found = prodRes.data.find(p => p.id === id);
        if (found) setProduct(found);
        else setError('Product not found.');
      } else setError('Could not load product data.');
      if (storeRes.success) setStores(storeRes.data);
      setLoading(false);
    }
    loadData();
  }, [id]);

  if (loading) return <LoadingSpinner message={'Loading product ' + id + '...'} />;

  if (error || !product) {
    return (
      <div className="page-container">
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', padding: '24px', marginTop: '24px' }}>
          <div style={{ fontWeight: 700, color: '#b91c1c' }}>Product Not Found</div>
          <Link to="/products" style={{ display: 'inline-block', marginTop: '14px', color: '#2563eb', fontWeight: 600, fontSize: '13px' }}>Back to Products</Link>
        </div>
      </div>
    );
  }

  const st          = STATUS_LABELS[product.status] || STATUS_LABELS.NORMAL;
  const catColor    = CATEGORY_COLORS[product.category] || '#2563eb';
  const priceDiff   = product.defaultPrice - product.competitorPrice;
  const demandRange = product.maxDemand - product.minDemand;
  const avgRelative = demandRange > 0 ? ((product.avgDemand - product.minDemand) / demandRange) * 100 : 50;
  const maxPriceAxis = Math.max(product.defaultPrice, product.competitorPrice) * 1.1;

  const totalNetworkDemand = stores.reduce((sum, s) => sum + s.avgDailyDemand, 0);
  const storeContributions = stores
    .map((s, idx) => {
      const share = totalNetworkDemand > 0 ? s.avgDailyDemand / totalNetworkDemand : 1 / stores.length;
      return { ...s, demandForProduct: Math.round(product.avgDemand * share * stores.length), sharePercent: Math.round(share * 100), color: STORE_COLORS[idx % STORE_COLORS.length] };
    })
    .sort((a, b) => b.demandForProduct - a.demandForProduct);

  const maxStoreDemand = storeContributions.length > 0 ? storeContributions[0].demandForProduct : 1;

  return (
    <div className="page-container">

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', fontSize: '13px', color: '#94a3b8' }}>
        <Link to="/products" style={{ color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}>Products</Link>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 18 6-6-6-6"/></svg>
        <span style={{ color: '#475569', fontWeight: 500 }}>{product.name}</span>
      </div>

      <div style={{ background: 'linear-gradient(135deg,#0f172a,#1e293b)', borderRadius: '14px', padding: '28px 32px', marginBottom: '24px', border: '1px solid #334155', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: '-40%', right: '-5%', width: '260px', height: '260px', background: 'radial-gradient(circle,' + catColor + '30,transparent 70%)', borderRadius: '50%', pointerEvents: 'none' }} />
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '20px', background: catColor + '25', color: catColor, border: '1px solid ' + catColor + '40' }}>{product.category}</span>
              <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '20px', background: '#ffffff18', color: st.color, border: '1px solid ' + st.border + '50' }}>{st.label}</span>
            </div>
            <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#f8fafc', margin: 0 }}>{product.name}</h2>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px', fontFamily: 'var(--font-mono)' }}>{product.id}</div>
          </div>
          <button onClick={() => navigate('/products')} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', borderRadius: '8px', border: '1px solid #334155', background: 'rgba(255,255,255,0.06)', color: '#94a3b8', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 18-6-6 6-6"/></svg>Back
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: '14px', marginBottom: '24px' }}>
        <StatCard label="Avg Demand" value={product.avgDemand} unit="units / day" color="#2563eb" icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/></svg>} />
        <StatCard label="Min Demand" value={product.minDemand} unit="units (low season)" color="#64748b" icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/></svg>} />
        <StatCard label="Max Demand" value={product.maxDemand} unit="units (peak)" color="#10b981" icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>} />
        <StatCard label="Avg Inventory" value={product.avgInventory} unit="units on hand" color="#0d9488" icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/></svg>} />
        <StatCard label="Price" value={'$' + Number(product.defaultPrice).toLocaleString()} unit={priceDiff <= 0 ? '$' + Math.abs(priceDiff).toFixed(2) + ' under competitor' : '$' + priceDiff.toFixed(2) + ' above competitor'} color={priceDiff <= 0 ? '#10b981' : '#ef4444'} icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>} />
        <StatCard label="Festival Lift" value={'+' + product.festivalDemandLift + '%'} unit="during peak events" color="#f59e0b" icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>} />
      </div>

      {/* ===== STORE CONTRIBUTION ===== */}
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '24px', marginBottom: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
          <div style={{ width: '4px', height: '20px', background: '#2563eb', borderRadius: '2px' }} />
          <div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>Store Contribution</div>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '1px' }}>Which stores carry this product and how much demand each one contributes</div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '28px 1fr 100px 80px 100px', gap: '16px', padding: '8px 16px', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#94a3b8', borderBottom: '1px solid #f1f5f9', marginBottom: '4px' }}>
          <div>#</div><div>Store</div>
          <div style={{ textAlign: 'right' }}>Demand/day</div>
          <div style={{ textAlign: 'right' }}>Share</div>
          <div style={{ textAlign: 'right' }}>Fulfillment</div>
        </div>

        {storeContributions.map((s, idx) => {
          const ty = TYPE_LABELS[s.type] || TYPE_LABELS.BUSINESS;
          const fc = s.stockFulfillmentRate >= 90 ? '#10b981' : s.stockFulfillmentRate >= 80 ? '#f59e0b' : '#ef4444';
          const bw = maxStoreDemand > 0 ? (s.demandForProduct / maxStoreDemand) * 100 : 0;
          return (
            <div key={s.id} onClick={() => navigate('/stores/' + s.id)}
              style={{ display: 'grid', gridTemplateColumns: '28px 1fr 100px 80px 100px', alignItems: 'center', gap: '16px', padding: '13px 16px', borderRadius: '10px', cursor: 'pointer', marginBottom: '2px' }}
              onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >
              <div style={{ width: '26px', height: '26px', borderRadius: '50%', background: s.color + '18', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 800, color: s.color }}>{idx + 1}</div>

              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '6px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>{s.name}</span>
                  <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 7px', borderRadius: '10px', background: ty.color + '15', color: ty.color }}>{ty.label}</span>
                  <span style={{ fontSize: '10px', color: '#94a3b8' }}>{s.region} · {s.city}</span>
                </div>
                <div style={{ height: '6px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: bw + '%', background: 'linear-gradient(90deg,' + s.color + '70,' + s.color + ')', borderRadius: '4px' }} />
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '16px', fontWeight: 800, color: s.color }}>{s.demandForProduct}</span>
                <span style={{ fontSize: '10px', color: '#94a3b8', marginLeft: '3px' }}>u</span>
              </div>

              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>{s.sharePercent}%</span>
              </div>

              <div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '5px' }}>
                <span style={{ fontSize: '15px', fontWeight: 800, color: fc }}>{s.stockFulfillmentRate}%</span>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" strokeWidth="2"><path d="m9 18 6-6-6-6"/></svg>
              </div>
            </div>
          );
        })}

        <div style={{ marginTop: '10px', paddingTop: '12px', borderTop: '1px solid #f1f5f9', fontSize: '11px', color: '#94a3b8' }}>
          💡 Store demand share is estimated proportionally from each store's overall average daily demand. Click any row to view full store details.
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '24px' }}>
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '22px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '16px' }}>Demand Range</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#64748b', marginBottom: '8px' }}>
            <span>Min: <strong style={{ color: '#0f172a' }}>{product.minDemand}u</strong></span>
            <span>Avg: <strong style={{ color: '#2563eb' }}>{product.avgDemand}u</strong></span>
            <span>Max: <strong style={{ color: '#0f172a' }}>{product.maxDemand}u</strong></span>
          </div>
          <div style={{ position: 'relative', height: '10px', background: '#f1f5f9', borderRadius: '6px', marginBottom: '14px' }}>
            <div style={{ position: 'absolute', left: 0, top: 0, height: '100%', width: '100%', background: 'linear-gradient(90deg,#bfdbfe,#2563eb)', borderRadius: '6px', opacity: 0.3 }} />
            <div style={{ position: 'absolute', top: '-3px', left: 'calc(' + avgRelative + '% - 8px)', width: '16px', height: '16px', background: '#2563eb', borderRadius: '50%', border: '2.5px solid #fff', boxShadow: '0 0 0 2px #2563eb40' }} />
          </div>
          <div style={{ fontSize: '12px', color: '#64748b' }}>Swing: <strong style={{ color: '#0f172a' }}>{demandRange} units</strong></div>
          <div style={{ marginTop: '6px', fontSize: '12px', color: '#64748b' }}>Promo: <strong style={{ color: '#8b5cf6' }}>{product.activePromotionRate}%</strong> on promotion</div>
        </div>

        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '22px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '16px' }}>Price vs Competitor</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {[{ label: 'Your Price', value: product.defaultPrice, color: '#2563eb', bold: true }, { label: 'Competitor Price', value: product.competitorPrice, color: '#94a3b8', bold: false }].map(row => (
              <div key={row.label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px', fontSize: '12.5px' }}>
                  <span style={{ color: '#475569', fontWeight: row.bold ? 700 : 500 }}>{row.label}</span>
                  <span style={{ fontWeight: 700, color: row.color }}>${Number(row.value).toLocaleString()}</span>
                </div>
                <div style={{ height: '7px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: (row.value / maxPriceAxis * 100) + '%', background: row.color, borderRadius: '4px' }} />
                </div>
              </div>
            ))}
            <div style={{ padding: '9px 12px', borderRadius: '8px', background: priceDiff <= 0 ? '#ecfdf5' : '#fef2f2', fontSize: '12px', fontWeight: 600, color: priceDiff <= 0 ? '#10b981' : '#ef4444' }}>
              {priceDiff <= 0 ? '✓ $' + Math.abs(priceDiff).toFixed(2) + ' below competitor — competitive edge' : '⚠ $' + priceDiff.toFixed(2) + ' above competitor'}
            </div>
          </div>
        </div>
      </div>

      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>Run a Demand Forecast for this Product</div>
          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>Simulate scenarios and get reorder recommendations</div>
        </div>
        <Link to={'/forecast?productId=' + product.id} style={{ padding: '10px 20px', borderRadius: '8px', background: '#2563eb', color: '#fff', textDecoration: 'none', fontSize: '13px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
          Open Forecast Engine
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 18 6-6-6-6"/></svg>
        </Link>
      </div>

    </div>
  );
}
