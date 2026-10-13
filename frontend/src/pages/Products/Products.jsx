import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';


const CATEGORIES = ['All', 'Electronics', 'Clothing', 'Groceries', 'Toys', 'Furniture'];
const STATUS_LABELS = {
  HIGH_VELOCITY: { label: 'High Velocity', color: '#10b981', bg: '#ecfdf5', border: '#6ee7b7' },
  NORMAL: { label: 'Normal', color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
  SLOW_MOVING: { label: 'Slow Moving', color: '#64748b', bg: '#f1f5f9', border: '#cbd5e1' },
};

function SortIcon({ k, sortKey, sortDir }) {
  return (
    <span style={{ marginLeft: '4px', opacity: sortKey === k ? 1 : 0.3, fontSize: '11px' }}>
      {sortKey === k ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}
    </span>
  );
}

export default function Products() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState('All');
  const [sortKey, setSortKey] = useState('avgDemand');
  const [sortDir, setSortDir] = useState('desc');

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      const res = await api.getProducts();
      if (res.success) {
        setProducts(res.data);
      }
      setLoading(false);
    }
    loadData();
  }, []);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const filtered = products
    .filter(p => {
      const matchesCat = category === 'All' || p.category === category;
      const matchesSearch =
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.id.toLowerCase().includes(search.toLowerCase()) ||
        p.category.toLowerCase().includes(search.toLowerCase());
      return matchesCat && matchesSearch;
    })
    .sort((a, b) => {
      const av = a[sortKey], bv = b[sortKey];
      if (typeof av === 'number') return sortDir === 'asc' ? av - bv : bv - av;
      return sortDir === 'asc' ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
    });

  if (loading) return <LoadingSpinner message="Loading product catalog..." />;

  const highVelocity = products.filter(p => p.status === 'HIGH_VELOCITY').length;
  const totalAvgDemand = products.length > 0 ? Math.round(products.reduce((s, p) => s + p.avgDemand, 0) / products.length) : 0;

  return (
    <div className="page-container">
      {/* Summary Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', marginBottom: '24px' }}>
        {[
          { label: 'Total SKUs', value: products.length, unit: 'products', color: '#2563eb' },
          { label: 'High Velocity', value: highVelocity, unit: 'SKUs', color: '#10b981' },
          { label: 'Avg Demand', value: totalAvgDemand, unit: 'units', color: '#0d9488' },
          { label: 'Categories', value: 5, unit: 'product lines', color: '#8b5cf6' },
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

      {/* Toolbar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              style={{
                padding: '6px 14px',
                borderRadius: '20px',
                border: '1px solid',
                borderColor: category === cat ? '#2563eb' : '#e2e8f0',
                backgroundColor: category === cat ? '#eff6ff' : '#ffffff',
                color: category === cat ? '#1d4ed8' : '#64748b',
                fontWeight: category === cat ? 700 : 500,
                fontSize: '12px',
                cursor: 'pointer',
                transition: 'all 0.15s',
              }}
            >
              {cat}
              {cat !== 'All' && (
                <span style={{ marginLeft: '5px', opacity: 0.7 }}>
                  ({products.filter(p => p.category === cat).length})
                </span>
              )}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            padding: '8px 12px',
            width: '220px',
          }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
            </svg>
            <input
              type="text"
              placeholder="Search products..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '13px', color: '#0f172a', width: '100%' }}
            />
          </div>
          <div style={{ fontSize: '12px', color: '#94a3b8', whiteSpace: 'nowrap' }}>
            {filtered.length} of {products.length} SKUs
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="table-container">
        <table className="custom-table">
          <thead>
            <tr>
              <th style={{ cursor: 'pointer' }} onClick={() => handleSort('id')}>
                Product <SortIcon k="id" sortKey={sortKey} sortDir={sortDir} />
              </th>
              <th style={{ cursor: 'pointer' }} onClick={() => handleSort('category')}>
                Category <SortIcon k="category" sortKey={sortKey} sortDir={sortDir} />
              </th>
              <th style={{ cursor: 'pointer', textAlign: 'right' }} onClick={() => handleSort('avgDemand')}>
                Avg Demand <SortIcon k="avgDemand" sortKey={sortKey} sortDir={sortDir} />
              </th>
              <th style={{ cursor: 'pointer', textAlign: 'right' }} onClick={() => handleSort('avgInventory')}>
                Avg Inventory <SortIcon k="avgInventory" sortKey={sortKey} sortDir={sortDir} />
              </th>
              <th style={{ cursor: 'pointer', textAlign: 'right' }} onClick={() => handleSort('defaultPrice')}>
                Price <SortIcon k="defaultPrice" sortKey={sortKey} sortDir={sortDir} />
              </th>
              <th style={{ cursor: 'pointer', textAlign: 'right' }} onClick={() => handleSort('activePromotionRate')}>
                Promo Rate <SortIcon k="activePromotionRate" sortKey={sortKey} sortDir={sortDir} />
              </th>
              <th style={{ textAlign: 'right' }}>Competitor</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan="8" style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                  No products match your filters.
                </td>
              </tr>
            ) : (
              filtered.map((p) => {
                const st = STATUS_LABELS[p.status];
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
                      <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '13.5px' }}>{p.name}</div>
                      <div style={{ fontSize: '11px', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>{p.id}</div>
                    </td>
                    <td>
                      <span style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: '4px',
                        background: '#eff6ff',
                        color: '#1d4ed8',
                      }}>{p.category}</span>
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
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#0f172a' }}>
                        ${Number(p.defaultPrice).toLocaleString()}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <span style={{ fontFamily: 'var(--font-mono)', color: '#475569' }}>{p.activePromotionRate}%</span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <span style={{
                        fontSize: '12px',
                        fontWeight: 600,
                        color: priceDiff <= 0 ? '#10b981' : '#ef4444',
                      }}>
                        {priceDiff <= 0
                          ? `$${Math.abs(priceDiff).toFixed(2)} under`
                          : `$${priceDiff.toFixed(2)} above`}
                      </span>
                    </td>
                    <td>
                      <span style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '3px 8px',
                        borderRadius: '4px',
                        background: st.bg,
                        color: st.color,
                        border: `1px solid ${st.border}`,
                      }}>{st.label}</span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
