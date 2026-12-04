import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import StatusBadge from '../../components/common/StatusBadge';
import { CATEGORIES } from '../../utils/constants';
import {
  INTELLIGENCE_SORT_OPTIONS,
  INTELLIGENCE_STATUS_OPTIONS,
  buildIntelligenceQueryParams,
  buildInventorySummaryCards,
  filterIntelligenceBySearch,
} from './inventoryIntelligenceHelpers';

export default function Inventory() {
  const [searchParams] = useSearchParams();
  const [intelligence, setIntelligence] = useState(null);
  const [products, setProducts] = useState([]);
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [storeFilter, setStoreFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [forecastFilter, setForecastFilter] = useState('ALL');
  const [replenishmentFilter, setReplenishmentFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('highest_replenishment');
  const [searchTerm, setSearchTerm] = useState('');

  const [editProductId, setEditProductId] = useState(searchParams.get('productId') || '');
  const [editStoreId, setEditStoreId] = useState(searchParams.get('storeId') || '');
  const [editStock, setEditStock] = useState('');
  const [editReorderLevel, setEditReorderLevel] = useState('');
  const [editSafetyStock, setEditSafetyStock] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [showEditor, setShowEditor] = useState(
    Boolean(searchParams.get('productId') || searchParams.get('storeId')),
  );
  const [reloadTick, setReloadTick] = useState(0);

  const selectedPairRef = useRef({
    productId: searchParams.get('productId') || '',
    storeId: searchParams.get('storeId') || '',
  });
  const editorCardRef = useRef(null);

  const syncEditFields = useCallback((productId, storeId, list) => {
    if (!productId || !storeId) return;
    const match = list.find(
      (item) => item.productId === productId && item.storeId === storeId && !item.missingInventory,
    );
    if (match) {
      setEditStock(String(match.currentStock ?? ''));
      setEditReorderLevel(
        match.reorderLevel !== null && match.reorderLevel !== undefined
          ? String(match.reorderLevel)
          : '',
      );
      setEditSafetyStock(
        match.configuredSafetyStock !== null && match.configuredSafetyStock !== undefined
          ? String(match.configuredSafetyStock)
          : '',
      );
    } else {
      setEditStock('');
      setEditReorderLevel('');
      setEditSafetyStock('');
    }
  }, []);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadCatalog() {
      const [prodRes, storeRes] = await Promise.all([
        api.getProducts(),
        api.getStores(),
      ]);
      if (cancelled) return;
      const prodList = prodRes.success && Array.isArray(prodRes.data) ? prodRes.data : [];
      const storeList = storeRes.success && Array.isArray(storeRes.data) ? storeRes.data : [];
      setProducts(prodList);
      setStores(storeList);

      const cur = selectedPairRef.current;
      const nextProd = cur.productId || prodList[0]?.id || '';
      const nextStore = cur.storeId || storeList[0]?.id || '';
      selectedPairRef.current = { productId: nextProd, storeId: nextStore };
      setEditProductId(nextProd);
      setEditStoreId(nextStore);
    }
    loadCatalog();
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  useEffect(() => {
    let cancelled = false;
    async function fetchIntelligence() {
      const params = buildIntelligenceQueryParams({
        storeFilter,
        categoryFilter,
        statusFilter,
        forecastFilter,
        replenishmentFilter,
        sortBy,
      });
      const res = await api.getInventoryIntelligence(params);
      if (cancelled) return;
      if (!res.success || !res.data) {
        setError(res.error || 'Unable to load unified inventory intelligence.');
        setLoading(false);
        return;
      }
      setIntelligence(res.data);
      const cur = selectedPairRef.current;
      if (cur.productId && cur.storeId) {
        syncEditFields(cur.productId, cur.storeId, res.data.items || []);
      }
      setError(null);
      setLoading(false);
    }
    fetchIntelligence();
    return () => {
      cancelled = true;
    };
  }, [
    storeFilter,
    categoryFilter,
    statusFilter,
    forecastFilter,
    replenishmentFilter,
    sortBy,
    reloadTick,
    syncEditFields,
  ]);

  const applyFilterUpdate = (setter, value) => {
    setLoading(true);
    setError(null);
    setter(value);
  };

  const resetFilters = () => {
    setLoading(true);
    setError(null);
    setStoreFilter('ALL');
    setCategoryFilter('ALL');
    setStatusFilter('ALL');
    setForecastFilter('ALL');
    setReplenishmentFilter('ALL');
    setSortBy('highest_replenishment');
    setSearchTerm('');
  };

  const handleSaveInventory = async (e) => {
    e.preventDefault();
    setSaveError(null);
    setSaveMessage(null);

    if (!editProductId || !editStoreId) {
      setSaveError('Select both a product and a store.');
      return;
    }
    if (
      editStock.trim() === '' ||
      !Number.isInteger(Number(editStock)) ||
      Number(editStock) < 0
    ) {
      setSaveError('Current stock must be a non-negative whole number.');
      return;
    }

    const payload = { currentStock: Number(editStock) };
    if (editReorderLevel.trim() !== '') {
      const reorder = Number(editReorderLevel);
      if (!Number.isInteger(reorder) || reorder < 0) {
        setSaveError('Reorder level must be a non-negative whole number.');
        return;
      }
      payload.reorderLevel = reorder;
    }
    if (editSafetyStock.trim() !== '') {
      const safety = Number(editSafetyStock);
      if (!Number.isFinite(safety) || safety < 0) {
        setSaveError('Safety stock must be a non-negative number.');
        return;
      }
      payload.safetyStock = safety;
    }

    setSaving(true);
    const res = await api.updateInventory(editProductId, editStoreId, payload);
    setSaving(false);

    if (!res.success) {
      setSaveError(res.error || 'Failed to update inventory record.');
      return;
    }

    setSaveMessage(`Updated stock for ${editProductId} at ${editStoreId}.`);
    triggerReload();
  };

  const handleSelectRowForEdit = (item) => {
    selectedPairRef.current = {
      productId: item.productId,
      storeId: item.storeId,
    };
    setEditProductId(item.productId);
    setEditStoreId(item.storeId);
    syncEditFields(item.productId, item.storeId, intelligence?.items || []);
    setShowEditor(true);
    setSaveError(null);
    setSaveMessage(null);
    editorCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  if (loading && !intelligence) {
    return <LoadingSpinner message="Loading inventory intelligence..." />;
  }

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
              Failed to Load Inventory Intelligence
            </div>
            <div style={{ fontSize: '13.5px', color: '#64748b' }}>{error}</div>
          </div>
          <button
            type="button"
            onClick={triggerReload}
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

  const summary = intelligence?.summary || {};
  const allItems = intelligence?.items || [];
  const visibleItems = filterIntelligenceBySearch(allItems, searchTerm);
  const summaryCards = buildInventorySummaryCards(summary);

  return (
    <div className="page-container">
      {/* Header & Top Action Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '20px',
        }}
      >
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', margin: 0 }}>
            Inventory Intelligence & Replenishment Console
          </h2>
          <p style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>
            Store-level stock positions correlated with latest demand forecasts and open incoming purchase orders
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setShowEditor((prev) => !prev)}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#1e293b',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {showEditor ? 'Hide Stock Adjustment' : '+ Configure / Adjust Stock'}
          </button>
          <button
            type="button"
            onClick={triggerReload}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#334155',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '14px',
          marginBottom: '22px',
        }}
      >
        {summaryCards.map((card) => (
          <div
            key={card.label}
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '16px 18px',
              boxShadow: 'var(--shadow-xs)',
            }}
          >
            <div
              style={{
                fontSize: '11px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: '#94a3b8',
                marginBottom: '6px',
              }}
            >
              {card.label}
            </div>
            <div style={{ fontSize: '23px', fontWeight: 800, color: card.color }}>
              {card.value}
            </div>
            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
              {card.unit}
            </div>
          </div>
        ))}
      </div>

      {/* Collapsible Stock Adjustment Form */}
      {showEditor && (
        <div ref={editorCardRef} className="chart-card" style={{ marginBottom: '22px' }}>
          <div className="chart-header">
            <div>
              <div className="chart-title">Configure or Adjust Product–Store Stock</div>
              <div className="chart-subtitle">
                Update on-hand stock, configured reorder level, or safety stock threshold in PostgreSQL
              </div>
            </div>
          </div>

          {saveError && (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '10px 14px', borderRadius: '8px', fontSize: '13px', marginBottom: '14px' }}>
              ⚠️ {saveError}
            </div>
          )}
          {saveMessage && (
            <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', padding: '10px 14px', borderRadius: '8px', fontSize: '13px', marginBottom: '14px' }}>
              ✓ {saveMessage}
            </div>
          )}

          <form
            onSubmit={handleSaveInventory}
            style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', alignItems: 'end' }}
          >
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Product</label>
              <select
                value={editProductId}
                onChange={(e) => {
                  const nextProd = e.target.value;
                  selectedPairRef.current.productId = nextProd;
                  setEditProductId(nextProd);
                  syncEditFields(nextProd, editStoreId, allItems);
                }}
                className="form-select"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id} - {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Store</label>
              <select
                value={editStoreId}
                onChange={(e) => {
                  const nextStore = e.target.value;
                  selectedPairRef.current.storeId = nextStore;
                  setEditStoreId(nextStore);
                  syncEditFields(editProductId, nextStore, allItems);
                }}
                className="form-select"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} - {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Current Stock</label>
              <input
                type="number"
                min="0"
                step="1"
                required
                value={editStock}
                onChange={(e) => setEditStock(e.target.value)}
                placeholder="e.g. 50"
                className="form-input"
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Reorder Level (optional)</label>
              <input
                type="number"
                min="0"
                step="1"
                value={editReorderLevel}
                onChange={(e) => setEditReorderLevel(e.target.value)}
                placeholder="Unset"
                className="form-input"
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Safety Stock (optional)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={editSafetyStock}
                onChange={(e) => setEditSafetyStock(e.target.value)}
                placeholder="Unset"
                className="form-input"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary"
              style={{ width: '100%', padding: '10px 16px' }}
            >
              {saving ? 'Saving...' : 'Save Stock'}
            </button>
          </form>
        </div>
      )}

      {/* Filter & Sort Controls */}
      <div className="chart-card" style={{ marginBottom: '20px', padding: '16px 18px' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
            gap: '10px',
            alignItems: 'center',
          }}
        >
          <select
            aria-label="Filter by store"
            value={storeFilter}
            onChange={(e) => applyFilterUpdate(setStoreFilter, e.target.value)}
            className="form-select"
            style={{ fontSize: '12.5px', padding: '7px 10px' }}
          >
            <option value="ALL">All Stores</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id} - {s.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => applyFilterUpdate(setCategoryFilter, e.target.value)}
            className="form-select"
            style={{ fontSize: '12.5px', padding: '7px 10px' }}
          >
            <option value="ALL">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by inventory status"
            value={statusFilter}
            onChange={(e) => applyFilterUpdate(setStatusFilter, e.target.value)}
            className="form-select"
            style={{ fontSize: '12.5px', padding: '7px 10px' }}
          >
            {INTELLIGENCE_STATUS_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by forecast availability"
            value={forecastFilter}
            onChange={(e) => applyFilterUpdate(setForecastFilter, e.target.value)}
            className="form-select"
            style={{ fontSize: '12.5px', padding: '7px 10px' }}
          >
            <option value="ALL">Forecast: All</option>
            <option value="WITH_FORECAST">With Forecast Only</option>
            <option value="NO_FORECAST">No Forecast Only</option>
          </select>

          <select
            aria-label="Filter by replenishment need"
            value={replenishmentFilter}
            onChange={(e) => applyFilterUpdate(setReplenishmentFilter, e.target.value)}
            className="form-select"
            style={{ fontSize: '12.5px', padding: '7px 10px' }}
          >
            <option value="ALL">Replenishment: All</option>
            <option value="REQUIRED">Replenishment Needed Only</option>
          </select>

          <select
            aria-label="Sort inventory intelligence"
            value={sortBy}
            onChange={(e) => applyFilterUpdate(setSortBy, e.target.value)}
            className="form-select"
            style={{ fontSize: '12.5px', padding: '7px 10px' }}
          >
            {INTELLIGENCE_SORT_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                Sort: {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            marginTop: '12px',
            flexWrap: 'wrap',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '7px 12px',
              width: '260px',
            }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
            </svg>
            <input
              type="text"
              placeholder="Search SKU, product or store..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '13px', color: '#0f172a', width: '100%' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '12px', color: '#64748b' }}>
            <span>
              Showing <strong>{visibleItems.length}</strong> of {intelligence?.totalCount ?? 0} positions
            </span>
            <button
              type="button"
              onClick={resetFilters}
              style={{
                padding: '5px 10px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#334155',
                fontSize: '11.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Reset Filters
            </button>
          </div>
        </div>
      </div>

      {/* Unified Inventory Intelligence Table */}
      <div className="table-container">
        <table className="custom-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Store</th>
              <th style={{ textAlign: 'right' }}>Current Stock</th>
              <th style={{ textAlign: 'right' }}>Predicted Demand</th>
              <th style={{ textAlign: 'right' }}>Safety Stock</th>
              <th style={{ textAlign: 'right' }}>ML Rec Qty</th>
              <th style={{ textAlign: 'right' }}>Incoming PO</th>
              <th style={{ textAlign: 'right' }}>Effective / Need</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {(intelligence?.totalCount ?? 0) === 0 ? (
              <tr>
                <td colSpan="10" style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                  No inventory positions exist yet. Click &ldquo;+ Configure / Adjust Stock&rdquo; above to add a product–store record.
                </td>
              </tr>
            ) : visibleItems.length === 0 ? (
              <tr>
                <td colSpan="10" style={{ textAlign: 'center', padding: '36px', color: '#94a3b8' }}>
                  No inventory positions match your active filters.
                </td>
              </tr>
            ) : (
              visibleItems.map((item) => {
                const pairKey = `${item.productId}::${item.storeId}`;
                return (
                  <tr key={pairKey}>
                    <td>
                      <Link
                        to={`/products/${item.productId}`}
                        style={{ fontWeight: 700, color: '#0f172a', textDecoration: 'none' }}
                      >
                        {item.product?.name || item.productId}
                      </Link>
                      <div style={{ fontSize: '11px', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>
                        {item.product?.sku && item.product.sku !== item.productId ? `${item.productId} · ${item.product.sku}` : item.productId} · {item.product?.category || '—'}
                      </div>
                    </td>
                    <td>
                      <Link
                        to={`/stores/${item.storeId}`}
                        style={{ fontWeight: 600, color: '#0f172a', textDecoration: 'none' }}
                      >
                        {item.store?.name || item.storeId}
                      </Link>
                      <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                        {item.storeId}{item.store?.region ? ` · ${item.store.region}` : ''}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                      {item.currentStock !== null ? (
                        <>
                          <strong style={{ color: item.currentStock === 0 ? '#dc2626' : '#0f172a' }}>
                            {item.currentStock} u
                          </strong>
                          <div style={{ fontSize: '10.5px', color: '#94a3b8' }}>
                            {item.reorderLevel !== null ? `Min ${item.reorderLevel}` : 'No min'}
                          </div>
                        </>
                      ) : (
                        <span style={{ color: '#b45309', fontSize: '12px', fontWeight: 600 }}>
                          Missing record
                        </span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                      {item.predictedDemand !== null ? (
                        <>
                          <strong style={{ color: '#0f172a' }}>{item.predictedDemand} u</strong>
                          <div style={{ fontSize: '10.5px', color: '#94a3b8' }}>
                            {item.forecastDate}
                          </div>
                        </>
                      ) : (
                        <span style={{ color: '#94a3b8', fontSize: '12px' }}>No forecast</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: '12px', color: '#475569' }}>
                      {item.effectiveSafetyStock !== null ? (
                        <>
                          <span>{item.effectiveSafetyStock} u</span>
                          <div style={{ fontSize: '10px', color: '#94a3b8' }}>
                            {item.configuredSafetyStock !== null ? 'Configured' : item.safetyStockSource}
                          </div>
                        </>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>Unavailable</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
                      {item.originalRecommendedOrderQty !== null ? (
                        <strong style={{ color: '#334155' }}>
                          {item.originalRecommendedOrderQty > 0
                            ? `+${item.originalRecommendedOrderQty} u`
                            : '0 u'}
                        </strong>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>—</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
                      {item.incomingOrderQty > 0 ? (
                        <>
                          <strong style={{ color: '#7c3aed' }}>+{item.incomingOrderQty} u</strong>
                          <div style={{ fontSize: '10px', color: '#64748b' }}>
                            {item.incomingPurchaseOrders.length} open PO
                            {item.incomingPurchaseOrders.length > 1 ? 's' : ''}
                          </div>
                        </>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>0 u</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
                      {item.effectiveAvailableStock !== null ? (
                        <>
                          <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                            Eff: {item.effectiveAvailableStock} u
                          </div>
                          {item.remainingReplenishment !== null ? (
                            <strong
                              style={{
                                color: item.remainingReplenishment > 0 ? '#b91c1c' : '#059669',
                              }}
                            >
                              {item.remainingReplenishment > 0
                                ? `Need +${item.remainingReplenishment} u`
                                : 'Covered'}
                            </strong>
                          ) : (
                            <span style={{ fontSize: '11px', color: '#94a3b8' }}>No forecast</span>
                          )}
                        </>
                      ) : (
                        <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>Unavailable</span>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={item.status} />
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
                        {item.latestPredictionId ? (
                          <Link
                            to={`/explainability?predictionId=${encodeURIComponent(item.latestPredictionId)}`}
                            style={{
                              padding: '5px 8px',
                              borderRadius: '6px',
                              border: item.hasExplanation ? '1px solid #ddd6fe' : '1px solid #e2e8f0',
                              background: item.hasExplanation ? '#f5f3ff' : '#f8fafc',
                              color: item.hasExplanation ? '#6d28d9' : '#64748b',
                              fontSize: '11px',
                              fontWeight: 700,
                              textDecoration: 'none',
                            }}
                          >
                            {item.hasExplanation ? 'SHAP' : 'No SHAP'}
                          </Link>
                        ) : (
                          <Link
                            to={`/forecast?productId=${encodeURIComponent(item.productId)}`}
                            style={{
                              padding: '5px 8px',
                              borderRadius: '6px',
                              border: '1px solid #cbd5e1',
                              background: '#ffffff',
                              color: '#334155',
                              fontSize: '11px',
                              fontWeight: 600,
                              textDecoration: 'none',
                            }}
                          >
                            Forecast
                          </Link>
                        )}
                        {item.latestPredictionId &&
                          ((item.remainingReplenishment ?? 0) > 0 ||
                            (item.originalRecommendedOrderQty ?? 0) > 0) && (
                            <Link
                              to={`/purchase-orders/new?predictionId=${encodeURIComponent(item.latestPredictionId)}`}
                              style={{
                                padding: '5px 8px',
                                borderRadius: '6px',
                                background: '#2563eb',
                                color: '#ffffff',
                                fontSize: '11px',
                                fontWeight: 700,
                                textDecoration: 'none',
                              }}
                            >
                              Order
                            </Link>
                          )}
                        <button
                          type="button"
                          onClick={() => handleSelectRowForEdit(item)}
                          style={{
                            padding: '5px 8px',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            background: '#ffffff',
                            color: '#1e293b',
                            fontSize: '11px',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          Adjust
                        </button>
                      </div>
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
