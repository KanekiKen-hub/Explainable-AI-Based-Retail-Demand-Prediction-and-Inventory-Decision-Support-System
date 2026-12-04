import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const CATEGORIES = ['All', 'Electronics', 'Clothing', 'Groceries', 'Toys', 'Furniture'];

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
  const [error, setError] = useState(null);
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState('All');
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
    async function fetchProducts() {
      const res = await api.getProducts();
      if (cancelled) return;
      if (res.success) {
        setProducts(Array.isArray(res.data) ? res.data : []);
      } else {
        setError(res.error || 'Unable to load product catalog from database.');
      }
      setLoading(false);
    }
    fetchProducts();
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const filtered = products
    .filter((p) => {
      const matchesCat = category === 'All' || p.category === category;
      const q = search.toLowerCase();
      const matchesSearch =
        (p.name || '').toLowerCase().includes(q) ||
        (p.id || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    })
    .sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      if (typeof av === 'boolean' && typeof bv === 'boolean') {
        return sortDir === 'asc' ? Number(av) - Number(bv) : Number(bv) - Number(av);
      }
      return sortDir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });

  if (loading) return <LoadingSpinner message="Loading product catalog..." />;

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
              Failed to Load Products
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

  const activeCount = products.filter((p) => p.active !== false).length;
  const distinctCategories = new Set(products.map((p) => p.category)).size;
  const avgPrice =
    products.length > 0
      ? (products.reduce((sum, p) => sum + Number(p.unitPrice ?? p.defaultPrice ?? 0), 0) / products.length).toFixed(2)
      : '0.00';

  return (
    <div className="page-container">
      {/* Summary Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', marginBottom: '24px' }}>
        {[
          { label: 'Total SKUs', value: products.length, unit: 'catalog records', color: '#2563eb' },
          { label: 'Active SKUs', value: activeCount, unit: 'enabled for forecasting', color: '#10b981' },
          { label: 'Avg Catalog Price', value: `$${avgPrice}`, unit: 'unit price', color: '#0d9488' },
          { label: 'Categories', value: distinctCategories, unit: 'product lines', color: '#8b5cf6' },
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
                  ({products.filter((p) => p.category === cat).length})
                </span>
              )}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '8px 12px',
              width: '220px',
            }}
          >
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
              <th style={{ cursor: 'pointer' }} onClick={() => handleSort('sku')}>
                SKU <SortIcon k="sku" sortKey={sortKey} sortDir={sortDir} />
              </th>
              <th style={{ cursor: 'pointer' }} onClick={() => handleSort('category')}>
                Category <SortIcon k="category" sortKey={sortKey} sortDir={sortDir} />
              </th>
              <th style={{ cursor: 'pointer', textAlign: 'right' }} onClick={() => handleSort('unitPrice')}>
                Unit Price <SortIcon k="unitPrice" sortKey={sortKey} sortDir={sortDir} />
              </th>
              <th style={{ cursor: 'pointer', textAlign: 'right' }} onClick={() => handleSort('competitorPrice')}>
                Competitor Price <SortIcon k="competitorPrice" sortKey={sortKey} sortDir={sortDir} />
              </th>
              <th style={{ cursor: 'pointer', textAlign: 'right' }} onClick={() => handleSort('predictionDefaultPrice')}>
                Forecast Default <SortIcon k="predictionDefaultPrice" sortKey={sortKey} sortDir={sortDir} />
              </th>
              <th style={{ cursor: 'pointer' }} onClick={() => handleSort('active')}>
                Status <SortIcon k="active" sortKey={sortKey} sortDir={sortDir} />
              </th>
            </tr>
          </thead>
          <tbody>
            {products.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                  No products found in the database.
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                  No products match your filters.
                </td>
              </tr>
            ) : (
              filtered.map((p) => {
                const unitPrice = Number(p.unitPrice ?? p.defaultPrice ?? 0);
                const compPrice = p.competitorPrice !== null && p.competitorPrice !== undefined
                  ? Number(p.competitorPrice)
                  : null;
                const priceDiff = compPrice !== null ? unitPrice - compPrice : null;
                const isActive = p.active !== false;
                return (
                  <tr
                    key={p.id}
                    onClick={() => navigate(`/products/${p.id}`)}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = '')}
                  >
                    <td>
                      <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '13.5px' }}>{p.name}</div>
                      <div style={{ fontSize: '11px', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>{p.id}</div>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '12.5px', color: '#475569' }}>
                      {p.sku}
                    </td>
                    <td>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 600,
                          padding: '3px 8px',
                          borderRadius: '4px',
                          background: '#eff6ff',
                          color: '#1d4ed8',
                        }}
                      >
                        {p.category}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#0f172a' }}>
                        ${unitPrice.toLocaleString()}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {compPrice !== null ? (
                        <div>
                          <div style={{ fontFamily: 'var(--font-mono)', color: '#475569' }}>
                            ${compPrice.toLocaleString()}
                          </div>
                          <div
                            style={{
                              fontSize: '11px',
                              fontWeight: 600,
                              color: priceDiff <= 0 ? '#10b981' : '#ef4444',
                            }}
                          >
                            {priceDiff <= 0
                              ? `$${Math.abs(priceDiff).toFixed(2)} under`
                              : `$${priceDiff.toFixed(2)} above`}
                          </div>
                        </div>
                      ) : (
                        <span style={{ color: '#94a3b8', fontSize: '12px' }}>—</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: '#475569' }}>
                      {p.predictionDefaultPrice !== null && p.predictionDefaultPrice !== undefined
                        ? `$${Number(p.predictionDefaultPrice).toFixed(2)}`
                        : '—'}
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
  );
}
