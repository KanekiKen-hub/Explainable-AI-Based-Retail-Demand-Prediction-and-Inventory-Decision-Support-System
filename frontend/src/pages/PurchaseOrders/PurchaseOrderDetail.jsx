import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { PO_STATUS_STYLES } from './purchaseOrderConstants';

function generateReceiptKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `rcpt-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function PurchaseOrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [po, setPo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [actionSuccess, setActionSuccess] = useState(null);

  const [receiveQuantities, setReceiveQuantities] = useState({});
  const [receiptNotes, setReceiptNotes] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(generateReceiptKey);
  const [reloadTick, setReloadTick] = useState(0);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchOrder() {
      const res = await api.getPurchaseOrderById(id);
      if (cancelled) return;
      if (!res.success || !res.data) {
        setError(res.error || 'Purchase order not found.');
        setLoading(false);
        return;
      }
      const order = res.data;
      setPo(order);
      const initialQtys = {};
      for (const item of order.items || []) {
        initialQtys[item.productId] = String(item.outstandingQuantity ?? 0);
      }
      setReceiveQuantities(initialQtys);
      setLoading(false);
    }
    fetchOrder();
    return () => {
      cancelled = true;
    };
  }, [id, reloadTick]);

  const handleLifecycleAction = async (actionFn, successLabel) => {
    setActionError(null);
    setActionSuccess(null);
    setActionBusy(true);
    const res = await actionFn(id);
    setActionBusy(false);
    if (!res.success) {
      setActionError(res.error || 'Status transition failed.');
      return;
    }
    setPo(res.data);
    setActionSuccess(successLabel);
  };

  const handleReceiveGoods = async (e) => {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);

    const itemsPayload = [];
    for (const item of po.items || []) {
      const raw = receiveQuantities[item.productId];
      const qty = Number(raw);
      if (raw === '' || raw === undefined || qty === 0) continue;
      if (!Number.isInteger(qty) || qty < 1) {
        setActionError(`Received quantity for ${item.productId} must be a whole number >= 1.`);
        return;
      }
      if (qty > item.outstandingQuantity) {
        setActionError(`Cannot receive ${qty} units for ${item.productId}; only ${item.outstandingQuantity} outstanding.`);
        return;
      }
      itemsPayload.push({ productId: item.productId, quantityReceived: qty });
    }

    if (itemsPayload.length === 0) {
      setActionError('Enter a received quantity of at least 1 unit for at least one line item.');
      return;
    }

    setActionBusy(true);
    const res = await api.receiveGoods(po.id, {
      idempotencyKey,
      ...(receiptNotes.trim() ? { notes: receiptNotes.trim() } : {}),
      items: itemsPayload,
    });
    setActionBusy(false);

    if (!res.success) {
      setActionError(res.error || 'Goods receipt failed.');
      return;
    }

    const updatedOrder = res.data.purchaseOrder;
    setPo(updatedOrder);
    const nextQtys = {};
    for (const item of updatedOrder.items || []) {
      nextQtys[item.productId] = String(item.outstandingQuantity ?? 0);
    }
    setReceiveQuantities(nextQtys);
    setReceiptNotes('');
    setIdempotencyKey(generateReceiptKey());
    setActionSuccess(`Goods receipt recorded and store ${updatedOrder.storeId} inventory updated atomically.`);
  };

  if (loading) return <LoadingSpinner message="Loading purchase order..." />;

  if (error || !po) {
    return (
      <div className="page-container">
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', padding: '24px', marginTop: '24px' }}>
          <div style={{ fontWeight: 700, color: '#b91c1c' }}>Purchase Order Unavailable</div>
          <div style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>{error || 'Purchase order not found.'}</div>
          <div style={{ display: 'flex', gap: '12px', marginTop: '14px', alignItems: 'center' }}>
            <button type="button" onClick={triggerReload} style={{ padding: '6px 14px', borderRadius: '6px', border: '1px solid #fca5a5', background: '#fff', color: '#b91c1c', fontWeight: 600, cursor: 'pointer' }}>
              Retry
            </button>
            <Link to="/purchase-orders" style={{ color: '#2563eb', fontWeight: 600, fontSize: '13px' }}>
              Back to Purchase Orders
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const stStyle = PO_STATUS_STYLES[po.status] || PO_STATUS_STYLES.DRAFT;
  const canReceive = po.status === 'ORDERED' || po.status === 'PARTIALLY_RECEIVED';
  const snapshot = po.predictionSnapshot;

  return (
    <div className="page-container">
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', fontSize: '13px', color: '#94a3b8' }}>
        <Link to="/purchase-orders" style={{ color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}>Purchase Orders</Link>
        <span>/</span>
        <span style={{ color: '#475569', fontWeight: 500 }}>{po.poNumber}</span>
      </div>

      {/* Hero & Lifecycle Actions */}
      <div style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', borderRadius: '14px', padding: '24px 28px', marginBottom: '24px', color: '#ffffff', border: '1px solid #334155', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px', alignItems: 'flex-start' }}>
        <div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '20px', background: stStyle.bg, color: stStyle.color }}>
              {stStyle.label}
            </span>
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>
              Order Date: {new Date(po.orderDate).toLocaleDateString()}
            </span>
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>
              Expected Delivery: {po.expectedDeliveryDate ? new Date(po.expectedDeliveryDate).toLocaleDateString() : 'Unknown'}
            </span>
          </div>
          <h2 style={{ fontSize: '22px', fontWeight: 800, fontFamily: 'var(--font-mono)', margin: 0 }}>{po.poNumber}</h2>
          <div style={{ fontSize: '13px', color: '#cbd5e1', marginTop: '6px' }}>
            Supplier: <Link to={`/suppliers/${po.supplierId}`} style={{ color: '#60a5fa', fontWeight: 600 }}>{po.supplier?.name || po.supplierId}</Link>
            {' · '}
            Store: <Link to={`/stores/${po.storeId}`} style={{ color: '#60a5fa', fontWeight: 600 }}>{po.store?.name || po.storeId}</Link>
            {' · '}
            Total: <strong>${Number(po.totalAmount).toFixed(2)}</strong>
          </div>
          {po.notes && <div style={{ fontSize: '12.5px', color: '#94a3b8', marginTop: '6px' }}>Notes: {po.notes}</div>}
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {po.status === 'DRAFT' && (
            <>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => handleLifecycleAction((oid) => api.approvePurchaseOrder(oid), 'Purchase order approved.')}
                style={{ padding: '8px 14px', borderRadius: '8px', border: 'none', background: '#2563eb', color: '#fff', fontWeight: 700, fontSize: '12.5px', cursor: 'pointer' }}
              >
                Approve Order
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => handleLifecycleAction((oid) => api.cancelPurchaseOrder(oid), 'Purchase order cancelled.')}
                style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #ef4444', background: 'rgba(239,68,68,0.15)', color: '#fca5a5', fontWeight: 700, fontSize: '12.5px', cursor: 'pointer' }}
              >
                Cancel Order
              </button>
            </>
          )}
          {po.status === 'APPROVED' && (
            <>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => handleLifecycleAction((oid) => api.markPurchaseOrderOrdered(oid), 'Purchase order marked as Ordered.')}
                style={{ padding: '8px 14px', borderRadius: '8px', border: 'none', background: '#7c3aed', color: '#fff', fontWeight: 700, fontSize: '12.5px', cursor: 'pointer' }}
              >
                Mark as Ordered
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => handleLifecycleAction((oid) => api.cancelPurchaseOrder(oid), 'Purchase order cancelled.')}
                style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #ef4444', background: 'rgba(239,68,68,0.15)', color: '#fca5a5', fontWeight: 700, fontSize: '12.5px', cursor: 'pointer' }}
              >
                Cancel Order
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => navigate('/purchase-orders')}
            style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #334155', background: 'rgba(255,255,255,0.06)', color: '#94a3b8', fontWeight: 600, fontSize: '12.5px', cursor: 'pointer' }}
          >
            Back
          </button>
        </div>
      </div>

      {actionError && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '12px 16px', borderRadius: '8px', fontSize: '13px', marginBottom: '16px' }}>
          ⚠️ {actionError}
        </div>
      )}
      {actionSuccess && (
        <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', padding: '12px 16px', borderRadius: '8px', fontSize: '13px', marginBottom: '16px' }}>
          ✓ {actionSuccess}
        </div>
      )}

      {/* Prediction Snapshot Audit Panel */}
      {snapshot && (
        <div className="chart-card" style={{ marginBottom: '24px' }}>
          <div className="chart-header">
            <div>
              <div className="chart-title">Originating Demand Forecast Snapshot</div>
              <div className="chart-subtitle">
                Preserved immutable ML prediction context · Prediction ID: <span style={{ fontFamily: 'var(--font-mono)' }}>{po.predictionId}</span>
              </div>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
            {[
              { label: 'Predicted Demand', value: `${snapshot.predictedDemand} u` },
              { label: 'Inventory at Forecast', value: `${snapshot.currentInventory} u` },
              { label: 'Effective Safety Stock', value: `${snapshot.safetyStock} u (${snapshot.safetyStockSource})` },
              { label: 'ML Recommended Order', value: `${snapshot.recommendedOrderQty} u` },
            ].map((item) => (
              <div key={item.label} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px 14px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#94a3b8' }}>{item.label}</div>
                <div style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', fontFamily: 'var(--font-mono)', marginTop: '4px' }}>{item.value}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Line Items Table */}
      <div className="chart-card" style={{ marginBottom: '24px' }}>
        <div className="chart-header">
          <div>
            <div className="chart-title">Purchase Order Line Items</div>
            <div className="chart-subtitle">ML recommended quantity vs confirmed ordered quantity and receipt progress</div>
          </div>
        </div>
        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Product</th>
                <th style={{ textAlign: 'right' }}>ML Recommended</th>
                <th style={{ textAlign: 'right' }}>Ordered Qty</th>
                <th style={{ textAlign: 'right' }}>Received Qty</th>
                <th style={{ textAlign: 'right' }}>Outstanding</th>
                <th style={{ textAlign: 'right' }}>Unit Price</th>
                <th style={{ textAlign: 'right' }}>Line Total</th>
              </tr>
            </thead>
            <tbody>
              {(po.items || []).map((item) => (
                <tr key={item.id}>
                  <td>
                    <Link to={`/products/${item.productId}`} style={{ fontWeight: 700, color: '#0f172a', textDecoration: 'none' }}>
                      {item.product?.name || item.productId}
                    </Link>
                    <div style={{ fontSize: '11px', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>{item.productId}</div>
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: '#64748b' }}>
                    {item.recommendedQuantity !== null && item.recommendedQuantity !== undefined ? `${item.recommendedQuantity} u` : '—'}
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{item.orderedQuantity} u</td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: '#047857', fontWeight: 700 }}>{item.receivedQuantity} u</td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: item.outstandingQuantity > 0 ? '#b45309' : '#64748b' }}>
                    {item.outstandingQuantity} u
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                    {item.unitPrice !== null && item.unitPrice !== undefined ? `$${Number(item.unitPrice).toFixed(2)}` : 'Unknown'}
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                    ${Number(item.lineTotal).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Goods Receipt Workflow */}
      {canReceive && (
        <div className="chart-card" style={{ marginBottom: '24px' }}>
          <div className="chart-header">
            <div>
              <div className="chart-title">Record Goods Receipt</div>
              <div className="chart-subtitle">
                Atomically record delivered quantities and increment store {po.storeId} inventory
              </div>
            </div>
          </div>
          <form onSubmit={handleReceiveGoods}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px', marginBottom: '16px' }}>
              {(po.items || []).filter((it) => it.outstandingQuantity > 0).map((item) => (
                <div key={item.id} className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">
                    {item.productId} — {item.product?.name}
                    <span className="form-hint">Outstanding: {item.outstandingQuantity} units</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={item.outstandingQuantity}
                    step="1"
                    value={receiveQuantities[item.productId] ?? ''}
                    onChange={(e) =>
                      setReceiveQuantities((prev) => ({
                        ...prev,
                        [item.productId]: e.target.value,
                      }))
                    }
                    className="form-input"
                  />
                </div>
              ))}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">
                  Receipt Notes (Optional)
                  <span className="form-hint">Idempotency ref: {idempotencyKey.slice(0, 8)}</span>
                </label>
                <input
                  type="text"
                  value={receiptNotes}
                  onChange={(e) => setReceiptNotes(e.target.value)}
                  placeholder="Packing slip / delivery note"
                  className="form-input"
                />
              </div>
            </div>
            <button type="submit" disabled={actionBusy} className="btn-primary" style={{ width: 'auto', padding: '10px 20px' }}>
              {actionBusy ? 'Recording Receipt...' : 'Confirm Goods Receipt'}
            </button>
          </form>
        </div>
      )}

      {/* Goods Receipt Audit Trail */}
      <div className="chart-card">
        <div className="chart-header">
          <div>
            <div className="chart-title">Goods Receipt Audit Trail ({(po.receipts || []).length})</div>
            <div className="chart-subtitle">Recorded stock receipts and inventory before/after balances</div>
          </div>
        </div>
        {(po.receipts || []).length === 0 ? (
          <div style={{ padding: '20px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
            No goods receipts recorded for this purchase order yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {po.receipts.map((receipt) => (
              <div key={receipt.id} style={{ border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px 16px', background: '#f8fafc' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', color: '#475569', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                  <span><strong>Receipt ID:</strong> <span style={{ fontFamily: 'var(--font-mono)' }}>{receipt.id}</span></span>
                  <span><strong>Received At:</strong> {new Date(receipt.receivedAt).toLocaleString()}</span>
                </div>
                {receipt.notes && <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '8px' }}>Notes: {receipt.notes}</div>}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                  {(receipt.items || []).map((ri) => (
                    <div key={ri.id} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '8px 12px', fontSize: '12.5px' }}>
                      <strong>{ri.product?.name || ri.productId}</strong>: +{ri.quantityReceived} u (Stock: {ri.previousStock} → {ri.newStock})
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
