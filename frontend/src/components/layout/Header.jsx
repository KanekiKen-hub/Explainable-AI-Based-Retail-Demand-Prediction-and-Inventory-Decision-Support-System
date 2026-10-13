import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { PRODUCTS, STORES } from '../../utils/constants';

const PAGE_META = {
  '/': {
    title: 'Overview',
    subtitle: 'Monitor demand, inventory and retail performance',
  },
  '/forecast': {
    title: 'Demand Forecast',
    subtitle: 'Simulate scenarios and generate inventory recommendations',
  },
  '/inventory': {
    title: 'Inventory',
    subtitle: 'Stock monitoring, safety buffers and reorder decisions',
  },
  '/products': {
    title: 'Products',
    subtitle: 'SKU analytics across all categories and pricing',
  },
  '/stores': {
    title: 'Stores',
    subtitle: 'Network performance across all retail locations',
  },
  '/analytics': {
    title: 'Analytics',
    subtitle: 'Deep-dive into demand patterns, seasonality and promotions',
  },
};

export default function Header() {
  const [isBackendOnline, setIsBackendOnline] = useState(false);
  const [checking, setChecking] = useState(true);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [showProfile, setShowProfile] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const dropdownRef = useRef(null);
  const profileRef = useRef(null);

  const rawMeta = PAGE_META[location.pathname];
  const meta = rawMeta ||
    (location.pathname.startsWith('/products/') ? {
      title: 'Product Details',
      subtitle: 'Analytics, pricing and demand breakdown for this SKU',
    } : location.pathname.startsWith('/stores/') ? {
      title: 'Store Details',
      subtitle: 'Performance metrics and product catalogue for this location',
    } : {
      title: 'Retail Intelligence',
      subtitle: 'Demand forecasting and inventory optimization',
    });

  useEffect(() => {
    async function checkHealth() {
      setChecking(true);
      const res = await api.checkHealth();
      setIsBackendOnline(res.success && res.data?.status === 'ok');
      setChecking(false);
    }
    checkHealth();
    const interval = setInterval(checkHealth, 15000);
    return () => clearInterval(interval);
  }, []);

  // Build search results from constants whenever query changes
  useEffect(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      setResults([]);
      setShowDropdown(false);
      setActiveIndex(-1);
      return;
    }

    const matchedProducts = PRODUCTS
      .filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .map(p => ({ type: 'product', id: p.id, label: p.name, sub: p.category, route: `/products?q=${encodeURIComponent(p.id)}` }));

    const matchedStores = STORES
      .filter(s =>
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.region.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .map(s => ({ type: 'store', id: s.id, label: s.name, sub: `${s.region} Region`, route: `/stores?q=${encodeURIComponent(s.id)}` }));

    const combined = [...matchedProducts, ...matchedStores];
    setResults(combined);
    setShowDropdown(combined.length > 0);
    setActiveIndex(-1);
  }, [query]);

  // Close search dropdown when clicking outside
  useEffect(() => {
    function handleClick(e) {
      if (
        dropdownRef.current && !dropdownRef.current.contains(e.target) &&
        inputRef.current && !inputRef.current.contains(e.target)
      ) {
        setShowDropdown(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowProfile(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  function handleSelect(item) {
    setQuery('');
    setShowDropdown(false);
    navigate(item.route);
  }

  function handleKeyDown(e) {
    if (!showDropdown) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(i => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(i => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      if (activeIndex >= 0 && results[activeIndex]) {
        handleSelect(results[activeIndex]);
      } else if (results.length > 0) {
        handleSelect(results[0]);
      }
    } else if (e.key === 'Escape') {
      setShowDropdown(false);
      setQuery('');
    }
  }

  return (
    <header className="top-header">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <h1 style={{ fontSize: '17px', fontWeight: 700, color: '#0f172a', letterSpacing: '-0.01em' }}>
          {meta.title}
        </h1>
        <span style={{ fontSize: '12.5px', color: '#64748b' }}>
          {meta.subtitle}
        </span>
      </div>

      <div className="header-meta">
        {/* Global Search */}
        <div style={{ position: 'relative', width: '280px' }}>
          <div
            className="header-search"
            style={{
              width: '100%',
              borderColor: showDropdown ? '#2563eb' : undefined,
              boxShadow: showDropdown ? '0 0 0 3px rgba(37,99,235,0.1)' : undefined,
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
            <input
              ref={inputRef}
              type="text"
              placeholder="Search products, stores..."
              value={query}
              onChange={e => setQuery(e.target.value)}
              onFocus={() => query.trim() && setShowDropdown(results.length > 0)}
              onKeyDown={handleKeyDown}
              style={{ width: '100%' }}
            />
            {query && (
              <button
                onClick={() => { setQuery(''); setShowDropdown(false); }}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0 2px', color: '#94a3b8', display: 'flex', alignItems: 'center' }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>

          {/* Dropdown */}
          {showDropdown && results.length > 0 && (
            <div
              ref={dropdownRef}
              style={{
                position: 'absolute',
                top: 'calc(100% + 6px)',
                left: 0,
                right: 0,
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                boxShadow: '0 8px 24px rgba(0,0,0,0.1)',
                zIndex: 999,
                overflow: 'hidden',
              }}
            >
              {results.filter(r => r.type === 'product').length > 0 && (
                <div style={{ padding: '8px 12px 4px', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#94a3b8' }}>
                  Products
                </div>
              )}
              {results.map((item, idx) => {
                const isProduct = item.type === 'product';
                const showStoreHeader =
                  item.type === 'store' &&
                  (idx === 0 || results[idx - 1].type === 'product');
                return (
                  <React.Fragment key={item.id}>
                    {showStoreHeader && (
                      <div style={{ padding: '8px 12px 4px', borderTop: results.filter(r => r.type === 'product').length > 0 ? '1px solid #f1f5f9' : 'none', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#94a3b8' }}>
                        Stores
                      </div>
                    )}
                    <div
                      onClick={() => handleSelect(item)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '9px 12px',
                        cursor: 'pointer',
                        background: activeIndex === idx ? '#f8fafc' : 'transparent',
                        transition: 'background 0.1s',
                      }}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onMouseLeave={() => setActiveIndex(-1)}
                    >
                      <div style={{
                        width: '28px', height: '28px', borderRadius: '6px', flexShrink: 0,
                        background: isProduct ? '#eff6ff' : '#f0fdfa',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: isProduct ? '#2563eb' : '#0d9488',
                      }}>
                        {isProduct ? (
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
                          </svg>
                        ) : (
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                            <polyline points="9 22 9 12 15 12 15 22" />
                          </svg>
                        )}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {item.label}
                        </div>
                        <div style={{ fontSize: '11px', color: '#94a3b8' }}>{item.sub}</div>
                      </div>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" strokeWidth="2">
                        <path d="m9 18 6-6-6-6" />
                      </svg>
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>

        {/* Notification */}
        <button style={{
          width: '36px',
          height: '36px',
          borderRadius: '8px',
          border: '1px solid #e2e8f0',
          background: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          color: '#64748b',
          position: 'relative',
        }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
          <span style={{
            position: 'absolute',
            top: '7px',
            right: '7px',
            width: '6px',
            height: '6px',
            borderRadius: '50%',
            backgroundColor: '#ef4444',
            border: '1.5px solid #fff',
          }} />
        </button>

        {/* API Status */}
        <div className={`status-indicator ${isBackendOnline ? '' : 'offline'}`}>
          <div className="dot" />
          <span>
            {checking ? 'Connecting...' : isBackendOnline ? 'API Online' : 'API Offline'}
          </span>
        </div>

        {/* User Avatar + Profile Dropdown */}
        <div ref={profileRef} style={{ position: 'relative', flexShrink: 0 }}>
          <div
            onClick={() => setShowProfile(v => !v)}
            style={{
              width: '36px', height: '36px', borderRadius: '8px',
              background: 'linear-gradient(135deg, #2563eb, #0d9488)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#ffffff', fontSize: '13px', fontWeight: 700,
              cursor: 'pointer', userSelect: 'none',
              boxShadow: showProfile ? '0 0 0 3px rgba(37,99,235,0.25)' : 'none',
              transition: 'box-shadow 0.15s',
            }}
          >
            RI
          </div>

          {showProfile && (
            <div style={{
              position: 'absolute', top: 'calc(100% + 10px)', right: 0,
              width: '268px', background: '#ffffff',
              border: '1px solid #e2e8f0', borderRadius: '14px',
              boxShadow: '0 16px 40px rgba(0,0,0,0.13)', zIndex: 1000,
              overflow: 'hidden',
            }}>
              {/* Avatar + Name */}
              <div style={{ padding: '18px 16px 14px', display: 'flex', alignItems: 'center', gap: '12px', borderBottom: '1px solid #f1f5f9' }}>
                <div style={{ width: '46px', height: '46px', borderRadius: '50%', background: 'linear-gradient(135deg,#2563eb,#0d9488)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '16px', fontWeight: 800, flexShrink: 0 }}>RI</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Retail Admin</div>
                  <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>admin@retailiq.com</div>
                </div>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: isBackendOnline ? '#10b981' : '#ef4444', flexShrink: 0 }} title={isBackendOnline ? 'Online' : 'Offline'} />
              </div>

              {/* Profile actions */}
              <div style={{ padding: '6px 8px' }}>
                {[
                  { label: 'View Profile',      sub: 'Account details & avatar',    icon: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', color: '#2563eb', bg: '#eff6ff' },
                  { label: 'Account Settings',  sub: 'Password, email, security',   icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z', color: '#475569', bg: '#f8fafc' },
                  { label: 'Notifications',     sub: 'Alerts & reorder updates',    icon: 'M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0', color: '#8b5cf6', bg: '#f5f3ff' },
                  { label: 'Appearance',         sub: 'Theme, language & display',   icon: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 2v20M2 12h20', color: '#0d9488', bg: '#f0fdfa' },
                  { label: 'Help & Support',    sub: 'Docs, FAQ & contact',         icon: 'M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01', color: '#f59e0b', bg: '#fffbeb' },
                ].map(item => (
                  <div
                    key={item.label}
                    onClick={() => { setShowProfile(false); alert(item.label + ' — coming soon!'); }}
                    style={{ display: 'flex', alignItems: 'center', gap: '11px', padding: '9px 10px', borderRadius: '9px', cursor: 'pointer' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ width: '34px', height: '34px', borderRadius: '8px', background: item.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={item.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d={item.icon}/>
                      </svg>
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>{item.label}</div>
                      <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '1px' }}>{item.sub}</div>
                    </div>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" strokeWidth="2"><path d="m9 18 6-6-6-6"/></svg>
                  </div>
                ))}
              </div>

              {/* Sign Out */}
              <div style={{ padding: '6px 8px 8px', borderTop: '1px solid #f1f5f9' }}>
                <div
                  onClick={() => { setShowProfile(false); alert('Sign out — connect your auth system here.'); }}
                  style={{ display: 'flex', alignItems: 'center', gap: '11px', padding: '9px 10px', borderRadius: '9px', cursor: 'pointer' }}
                  onMouseEnter={e => e.currentTarget.style.background = '#fef2f2'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <div style={{ width: '34px', height: '34px', borderRadius: '8px', background: '#fef2f2', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                      <polyline points="16 17 21 12 16 7"/>
                      <line x1="21" y1="12" x2="9" y2="12"/>
                    </svg>
                  </div>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: '#ef4444' }}>Sign Out</div>
                    <div style={{ fontSize: '11px', color: '#fca5a5', marginTop: '1px' }}>End your session</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}


