import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { PO_STATUSES, PO_STATUS_STYLES } from './purchaseOrderConstants';

export default function PurchaseOrders() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [total, setTotal] = useState(0);
  const [suppliers, setSuppliers] = useState([]);
  const [stores, setStores] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [storeFilter, setStoreFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchOrdersAndFilters() {
      const params = {
        limit: 50,
        ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
        ...(supplierFilter ? { supplierId: supplierFilter } : {}),
        ...(storeFilter ? { storeId: storeFilter } : {}),
      };

      const [poRes, supRes, storeRes] = await Promise.all([
        api.getPurchaseOrders(params),
        api.getSuppliers(),
        api.getStores(),
      ]);
      if (cancelled) return;

      if (!poRes.success) {
        setError(poRes.error || 'Unable to load purchase orders from database.');
        setLoading(false);
        return;
      }

      setOrders(poRes.data?.items || []);
      setTotal(poRes.data?.total ?? 0);
      setSuppliers(supRes.success && Array.isArray(supRes.data) ? supRes.data : []);
      setStores(storeRes.success && Array.isArray(storeRes.data) ? storeRes.data : []);
      setLoading(false);
    }
    fetchOrdersAndFilters();
    return () => {
      cancelled = true;
    };
  }, [statusFilter, supplierFilter, storeFilter, reloadTick]);

  if (loading) return <LoadingSpinner message="Loading purchase orders..." />;

  if (error) {
    return (
      <div className="page-container">
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', padding: '24px', marginTop: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontWeight: 700, color: '#b91c1c', marginBottom: '4px' }}>Failed to Load Purchase Orders</div>
            <div style={{ fontSize: '13.5px', color: '#64748b' }}>{error}</div>
          </div>
          <button type="button" onClick={triggerReload} style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #fca5a5', background: '#fff', color: '#b91c1c', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  const awaitingReceipt = orders.filter((o) => o.status === 'ORDERED' || o.status === 'PARTIALLY_RECEIVED').length;
  const forecastLinkedCount = orders.filter((o) => Boolean(o.predictionId)).length;

  return (
    <div className="page-container">
      {/* Header CTA & Summary */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', gap: '12px', flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', margin: 0 }}>
            Procurement Orders ({total})
          </h2>
          <p style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>
            Track ML forecast-driven purchase orders from Draft through Goods Receipt
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <Link
            to="/suppliers"
            style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', color: '#1e293b', fontSize: '13px', fontWeight: 600, textDecoration: 'none' }}
          >
            Manage Suppliers
          </Link>
          <Link
            to="/purchase-orders/new"
            className="btn-primary"
            style={{ width: 'auto', padding: '9px 18px', fontSize: '13px', textDecoration: 'none' }}
          >
            + Create Purchase Order
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', marginBottom: '20px' }}>
        {[
          { label: 'Matching Orders', value: total, unit: 'persisted POs', color: '#2563eb' },
          { label: 'Forecast-Linked', value: forecastLinkedCount, unit: 'from ML predictions', color: '#0d9488' },
          { label: 'Awaiting Receipt', value: awaitingReceipt, unit: 'ordered / partial', color: '#7c3aed' },
        ].map((card) => (
          <div key={card.label} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '16px 18px', boxShadow: 'var(--shadow-xs)' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#94a3b8', marginBottom: '6px' }}>{card.label}</div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: card.color }}>{card.value}</div>
            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>{card.unit}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {PO_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setLoading(true);
                setStatusFilter(st);
              }}
              style={{
                padding: '6px 12px',
                borderRadius: '20px',
                border: '1px solid',
                borderColor: statusFilter === st ? '#2563eb' : '#e2e8f0',
                backgroundColor: statusFilter === st ? '#eff6ff' : '#ffffff',
                color: statusFilter === st ? '#1d4ed8' : '#64748b',
                fontWeight: statusFilter === st ? 700 : 500,
                fontSize: '12px',
                cursor: 'pointer',
              }}
            >
              {st === 'ALL' ? 'All Statuses' : (PO_STATUS_STYLES[st]?.label || st)}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <select
            value={supplierFilter}
            onChange={(e) => {
              setLoading(true);
              setSupplierFilter(e.target.value);
            }}
            className="form-select"
            style={{ width: '190px', padding: '7px 10px', fontSize: '12.5px' }}
          >
            <option value="">All Suppliers</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select
            value={storeFilter}
            onChange={(e) => {
              setLoading(true);
              setStoreFilter(e.target.value);
            }}
            className="form-select"
            style={{ width: '190px', padding: '7px 10px', fontSize: '12.5px' }}
          >
            <option value="">All Stores</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>{s.id} - {s.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Purchase Orders Table */}
      <div className="table-container">
        <table className="custom-table">
          <thead>
            <tr>
              <th>PO Number</th>
              <th>Status</th>
              <th>Supplier</th>
              <th>Store</th>
              <th style={{ textAlign: 'right' }}>ML Rec / Ordered</th>
              <th style={{ textAlign: 'right' }}>Received</th>
              <th style={{ textAlign: 'right' }}>Total Amount</th>
              <th>Expected Delivery</th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr>
                <td colSpan="8" style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                  No purchase orders found. Run a demand prediction or click "+ Create Purchase Order" to create one.
                </td>
              </tr>
            ) : (
              orders.map((po) => {
                const stStyle = PO_STATUS_STYLES[po.status] || PO_STATUS_STYLES.DRAFT;
                const totalRecommended = (po.items || []).reduce((sum, it) => sum + (it.recommendedQuantity ?? 0), 0);
                const hasRec = (po.items || []).some((it) => it.recommendedQuantity !== null && it.recommendedQuantity !== undefined);
                const totalOrdered = (po.items || []).reduce((sum, it) => sum + it.orderedQuantity, 0);
                const totalReceived = (po.items || []).reduce((sum, it) => sum + it.receivedQuantity, 0);

                return (
                  <tr
                    key={po.id}
                    onClick={() => navigate(`/purchase-orders/${po.id}`)}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = '')}
                  >
                    <td>
                      <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#2563eb' }}>{po.poNumber}</div>
                      <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                        {po.predictionId ? `Prediction linked` : 'Direct PO'} · {new Date(po.orderDate).toLocaleDateString()}
                      </div>
                    </td>
                    <td>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '4px',
                          background: stStyle.bg,
                          color: stStyle.color,
                          border: `1px solid ${stStyle.border}`,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {stStyle.label}
                      </span>
                    </td>
                    <td>{po.supplier?.name || po.supplierId}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{po.store?.name || po.storeId}</div>
                      <div style={{ fontSize: '11px', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>{po.storeId}</div>
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                      <span style={{ color: '#64748b' }}>{hasRec ? `${totalRecommended}u` : '—'}</span>
                      {' / '}
                      <strong style={{ color: '#0f172a' }}>{totalOrdered}u</strong>
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                      {totalReceived} / {totalOrdered} u
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                      ${Number(po.totalAmount).toFixed(2)}
                    </td>
                    <td style={{ fontSize: '12px', color: '#64748b' }}>
                      {po.expectedDeliveryDate ? new Date(po.expectedDeliveryDate).toLocaleDateString() : 'Unknown'}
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
