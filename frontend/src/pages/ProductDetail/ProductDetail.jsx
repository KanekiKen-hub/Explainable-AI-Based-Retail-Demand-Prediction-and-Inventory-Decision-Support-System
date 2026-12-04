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
  const [inventories, setInventories] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  const retryLoad = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchDetail() {
      const prodRes = await api.getProductById(id);
      if (cancelled) return;
      if (!prodRes.success || !prodRes.data) {
        setError(prodRes.error || 'Product not found.');
        setLoading(false);
        return;
      }
      setProduct(prodRes.data);

      const [invRes, histRes] = await Promise.all([
        api.getInventoryByProduct(id),
        api.getPredictionHistory({ productId: id, limit: 10 }),
      ]);
      if (cancelled) return;
      setInventories(invRes.success && Array.isArray(invRes.data) ? invRes.data : []);
      setHistory(histRes.success ? histRes.data?.items || [] : []);
      setLoading(false);
    }
    fetchDetail();
    return () => {
      cancelled = true;
    };
  }, [id, reloadTick]);

  if (loading) return <LoadingSpinner message={'Loading product ' + id + '...'} />;

  if (error || !product) {
    return (
      <div className="page-container">
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', padding: '24px', marginTop: '24px' }}>
          <div style={{ fontWeight: 700, color: '#b91c1c' }}>Product Unavailable</div>
          <div style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>{error || 'Product not found.'}</div>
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
            <Link to="/products" style={{ color: '#2563eb', fontWeight: 600, fontSize: '13px' }}>
              Back to Products
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const catColor = CATEGORY_COLORS[product.category] || '#2563eb';
  const unitPrice = Number(product.unitPrice ?? product.defaultPrice ?? 0);
  const competitorPrice =
    product.competitorPrice !== null && product.competitorPrice !== undefined
      ? Number(product.competitorPrice)
      : null;
  const priceDiff = competitorPrice !== null ? unitPrice - competitorPrice : null;
  const maxPriceAxis =
    competitorPrice !== null ? Math.max(unitPrice, competitorPrice, 1) * 1.1 : Math.max(unitPrice, 1) * 1.1;
  const totalConfiguredStock = inventories.reduce((sum, item) => sum + Number(item.currentStock || 0), 0);

  return (
    <div className="page-container">
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', fontSize: '13px', color: '#94a3b8' }}>
        <Link to="/products" style={{ color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}>Products</Link>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 18 6-6-6-6" /></svg>
        <span style={{ color: '#475569', fontWeight: 500 }}>{product.name}</span>
      </div>

      <div style={{ background: 'linear-gradient(135deg,#0f172a,#1e293b)', borderRadius: '14px', padding: '28px 32px', marginBottom: '24px', border: '1px solid #334155', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: '-40%', right: '-5%', width: '260px', height: '260px', background: 'radial-gradient(circle,' + catColor + '30,transparent 70%)', borderRadius: '50%', pointerEvents: 'none' }} />
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '20px', background: catColor + '25', color: catColor, border: '1px solid ' + catColor + '40' }}>
                {product.category}
              </span>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '3px 10px',
                  borderRadius: '20px',
                  background: '#ffffff18',
                  color: product.active !== false ? '#34d399' : '#94a3b8',
                  border: '1px solid rgba(255,255,255,0.2)',
                }}
              >
                {product.active !== false ? 'Active' : 'Inactive'}
              </span>
            </div>
            <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#f8fafc', margin: 0 }}>{product.name}</h2>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px', fontFamily: 'var(--font-mono)' }}>
              {product.sku && product.sku !== product.id ? `${product.id} · SKU ${product.sku}` : product.id}
            </div>
            {product.description && (
              <div style={{ fontSize: '13px', color: '#cbd5e1', marginTop: '8px' }}>{product.description}</div>
            )}
          </div>
          <button
            onClick={() => navigate('/products')}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', borderRadius: '8px', border: '1px solid #334155', background: 'rgba(255,255,255,0.06)', color: '#94a3b8', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 18-6-6 6-6" /></svg>
            Back
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: '14px', marginBottom: '24px' }}>
        <StatCard
          label="Catalog Unit Price"
          value={'$' + unitPrice.toLocaleString()}
          unit={
            priceDiff === null
              ? 'No competitor benchmark'
              : priceDiff <= 0
                ? '$' + Math.abs(priceDiff).toFixed(2) + ' under competitor'
                : '$' + priceDiff.toFixed(2) + ' above competitor'
          }
          color="#2563eb"
          icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>}
        />
        <StatCard
          label="Forecast Default Price"
          value={product.predictionDefaultPrice !== null && product.predictionDefaultPrice !== undefined ? `$${Number(product.predictionDefaultPrice).toFixed(2)}` : '—'}
          unit="training median input"
          color="#0d9488"
          icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17" /></svg>}
        />
        <StatCard
          label="Configured Stores"
          value={inventories.length}
          unit="with persisted inventory"
          color="#8b5cf6"
          icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>}
        />
        <StatCard
          label="Total Persisted Stock"
          value={totalConfiguredStock}
          unit="units across configured stores"
          color="#10b981"
          icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /></svg>}
        />
      </div>

      {/* Price vs Competitor */}
      {competitorPrice !== null && (
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '22px', marginBottom: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '16px' }}>Catalog Price vs Competitor</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {[
              { label: 'Catalog Unit Price', value: unitPrice, color: '#2563eb', bold: true },
              { label: 'Competitor Price', value: competitorPrice, color: '#94a3b8', bold: false },
            ].map((row) => (
              <div key={row.label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px', fontSize: '12.5px' }}>
                  <span style={{ color: '#475569', fontWeight: row.bold ? 700 : 500 }}>{row.label}</span>
                  <span style={{ fontWeight: 700, color: row.color }}>${Number(row.value).toLocaleString()}</span>
                </div>
                <div style={{ height: '7px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: (row.value / maxPriceAxis) * 100 + '%', background: row.color, borderRadius: '4px' }} />
                </div>
              </div>
            ))}
            <div style={{ padding: '9px 12px', borderRadius: '8px', background: priceDiff <= 0 ? '#ecfdf5' : '#fef2f2', fontSize: '12px', fontWeight: 600, color: priceDiff <= 0 ? '#10b981' : '#ef4444' }}>
              {priceDiff <= 0 ? '✓ $' + Math.abs(priceDiff).toFixed(2) + ' below competitor — competitive edge' : '⚠ $' + priceDiff.toFixed(2) + ' above competitor'}
            </div>
          </div>
        </div>
      )}

      {/* Store Inventory Table */}
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '24px', marginBottom: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>Persisted Store Inventory</div>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '1px' }}>Live inventory records stored in PostgreSQL for this SKU</div>
          </div>
          <Link to="/inventory" style={{ fontSize: '12.5px', fontWeight: 600, color: '#2563eb', textDecoration: 'none' }}>
            Manage Inventory →
          </Link>
        </div>

        {inventories.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
            No store inventory records are configured for this product yet.
          </div>
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Store</th>
                  <th>Region</th>
                  <th style={{ textAlign: 'right' }}>Current Stock</th>
                  <th style={{ textAlign: 'right' }}>Reorder Level</th>
                  <th style={{ textAlign: 'right' }}>Safety Stock</th>
                  <th>Last Updated</th>
                </tr>
              </thead>
              <tbody>
                {inventories.map((inv) => (
                  <tr
                    key={inv.id}
                    onClick={() => navigate(`/stores/${inv.storeId}`)}
                    style={{ cursor: 'pointer' }}
                  >
                    <td>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{inv.store?.name || inv.storeId}</div>
                      <div style={{ fontSize: '11px', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>{inv.storeId}</div>
                    </td>
                    <td>{inv.store?.region || '—'}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{inv.currentStock} u</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{inv.reorderLevel ?? '—'}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{inv.safetyStock ?? '20 (fallback)'}</td>
                    <td style={{ fontSize: '12px', color: '#64748b' }}>{new Date(inv.lastUpdatedAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Forecasts */}
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '24px', marginBottom: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
        <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', marginBottom: '12px' }}>
          Recent Forecast History
        </div>
        {history.length === 0 ? (
          <div style={{ padding: '20px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
            No persisted forecasts recorded for this product yet.
          </div>
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Forecast Date</th>
                  <th>Store</th>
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
                    <td>{item.store?.name || item.storeId}</td>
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

      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>Run a Demand Forecast for this Product</div>
          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>Simulate scenarios and get reorder recommendations</div>
        </div>
        <Link to={'/forecast?productId=' + product.id} style={{ padding: '10px 20px', borderRadius: '8px', background: '#2563eb', color: '#fff', textDecoration: 'none', fontSize: '13px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
          Open Forecast Engine
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 18 6-6-6-6" /></svg>
        </Link>
      </div>
    </div>
  );
}
