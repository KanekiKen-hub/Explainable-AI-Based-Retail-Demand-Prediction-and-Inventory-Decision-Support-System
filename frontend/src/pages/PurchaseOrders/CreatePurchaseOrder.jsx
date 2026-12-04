import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';

export default function CreatePurchaseOrder() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const requestedPredictionId = searchParams.get('predictionId') || '';

  const [predictions, setPredictions] = useState([]);
  const [selectedPrediction, setSelectedPrediction] = useState(null);
  const [eligibleSuppliers, setEligibleSuppliers] = useState([]);
  const [liveInventory, setLiveInventory] = useState(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [orderedQuantity, setOrderedQuantity] = useState('');
  const [unitPriceOverride, setUnitPriceOverride] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmedReview, setConfirmedReview] = useState(false);

  const [loading, setLoading] = useState(true);
  const [supplierLoading, setSupplierLoading] = useState(false);
  const [error, setError] = useState(null);
  const [supplierError, setSupplierError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [baseTimestampMs] = useState(() => Date.now());

  const triggerReload = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadPredictions() {
      const histRes = await api.getPredictionHistory({ limit: 50 });
      if (cancelled) return;
      if (!histRes.success) {
        setError(histRes.error || 'Unable to load completed demand predictions.');
        setLoading(false);
        return;
      }

      const list = histRes.data?.items || [];
      setPredictions(list);

      let activePred = requestedPredictionId
        ? list.find((p) => p.id === requestedPredictionId) || null
        : list[0] || null;

      if (requestedPredictionId && !activePred) {
        const singleRes = await api.getPredictionById(requestedPredictionId);
        if (cancelled) return;
        if (singleRes.success && singleRes.data) {
          activePred = singleRes.data;
          setPredictions((prev) => [singleRes.data, ...prev]);
        } else {
          setError(singleRes.error || `Prediction ${requestedPredictionId} was not found.`);
          setLoading(false);
          return;
        }
      }

      setSelectedPrediction(activePred);
      if (activePred) {
        setOrderedQuantity(String(Math.max(1, activePred.recommendedOrderQty)));
      }
      setLoading(false);
    }
    loadPredictions();
    return () => {
      cancelled = true;
    };
  }, [requestedPredictionId, reloadTick]);

  useEffect(() => {
    if (!selectedPrediction) return;
    let cancelled = false;
    async function loadPredictionContext() {
      const [supRes, invRes] = await Promise.all([
        api.getSuppliersByProduct(selectedPrediction.productId),
        api.getInventoryByPair(selectedPrediction.productId, selectedPrediction.storeId),
      ]);
      if (cancelled) return;

      if (!supRes.success) {
        setSupplierError(supRes.error || 'Unable to load eligible suppliers.');
        setEligibleSuppliers([]);
        setSelectedSupplierId('');
      } else {
        setSupplierError(null);
        const sups = Array.isArray(supRes.data) ? supRes.data : [];
        setEligibleSuppliers(sups);
        const first = sups[0] || null;
        setSelectedSupplierId(first?.supplierId || '');
        setUnitPriceOverride(
          first?.unitPrice !== null && first?.unitPrice !== undefined
            ? String(first.unitPrice)
            : '',
        );
      }

      setLiveInventory(invRes.success ? invRes.data : null);
      setSupplierLoading(false);
    }
    loadPredictionContext();
    return () => {
      cancelled = true;
    };
  }, [selectedPrediction]);

  const handleSelectPrediction = (predictionId) => {
    const found = predictions.find((p) => p.id === predictionId) || null;
    setSubmitError(null);
    setConfirmedReview(false);
    setSupplierLoading(true);
    setSelectedPrediction(found);
    if (found) {
      setOrderedQuantity(String(Math.max(1, found.recommendedOrderQty)));
      setSearchParams({ predictionId: found.id });
    }
  };

  const handleSelectSupplier = (supplierId) => {
    setSelectedSupplierId(supplierId);
    setSubmitError(null);
    const sup = eligibleSuppliers.find((s) => s.supplierId === supplierId);
    setUnitPriceOverride(
      sup?.unitPrice !== null && sup?.unitPrice !== undefined
        ? String(sup.unitPrice)
        : '',
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError(null);

    if (!selectedPrediction) {
      setSubmitError('Select a completed demand prediction first.');
      return;
    }
    if (!selectedSupplierId) {
      setSubmitError('Select an eligible supplier for this product.');
      return;
    }
    const qty = Number(orderedQuantity);
    if (!Number.isInteger(qty) || qty < 1) {
      setSubmitError('Order quantity must be a whole number of at least 1 unit.');
      return;
    }
    if (!confirmedReview) {
      setSubmitError('Confirm that you have reviewed the recommendation and supplier details before creating the order.');
      return;
    }

    const itemPayload = {
      productId: selectedPrediction.productId,
      orderedQuantity: qty,
    };
    if (unitPriceOverride.trim() !== '') {
      const parsedPrice = Number(unitPriceOverride);
      if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
        setSubmitError('Unit purchase price must be a non-negative number.');
        return;
      }
      itemPayload.unitPrice = parsedPrice;
    }

    setSubmitting(true);
    const res = await api.createPurchaseOrder({
      supplierId: selectedSupplierId,
      storeId: selectedPrediction.storeId,
      predictionId: selectedPrediction.id,
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      items: [itemPayload],
    });
    setSubmitting(false);

    if (!res.success) {
      setSubmitError(res.error || 'Failed to create purchase order.');
      return;
    }

    navigate(`/purchase-orders/${res.data.id}`);
  };

  if (loading) return <LoadingSpinner message="Loading forecast recommendation..." />;

  if (error) {
    return (
      <div className="page-container">
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', padding: '24px', marginTop: '24px' }}>
          <div style={{ fontWeight: 700, color: '#b91c1c' }}>Unable to Initialize Purchase Order</div>
          <div style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>{error}</div>
          <div style={{ display: 'flex', gap: '12px', marginTop: '14px', alignItems: 'center' }}>
            <button type="button" onClick={triggerReload} style={{ padding: '6px 14px', borderRadius: '6px', border: '1px solid #fca5a5', background: '#fff', color: '#b91c1c', fontWeight: 600, cursor: 'pointer' }}>
              Retry
            </button>
            <Link to="/forecast" style={{ color: '#2563eb', fontWeight: 600, fontSize: '13px' }}>
              Go to Demand Forecast
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!selectedPrediction) {
    return (
      <div className="page-container">
        <div className="chart-card" style={{ textAlign: 'center', padding: '40px' }}>
          <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', marginBottom: '8px' }}>
            No Completed Demand Predictions Found
          </h3>
          <p style={{ fontSize: '13.5px', color: '#64748b', marginBottom: '20px' }}>
            Purchase orders are generated from completed ML demand forecasts and inventory recommendations. Run a forecast first to create a traceable purchase order.
          </p>
          <Link to="/forecast" className="btn-primary" style={{ width: 'auto', display: 'inline-flex', padding: '10px 20px', textDecoration: 'none' }}>
            Open Demand Forecast →
          </Link>
        </div>
      </div>
    );
  }

  const chosenSupplier = eligibleSuppliers.find((s) => s.supplierId === selectedSupplierId) || null;
  const mlRecommended = selectedPrediction.recommendedOrderQty;
  const parsedOrdered = Number(orderedQuantity) || 0;
  const adjustmentDelta = parsedOrdered - mlRecommended;
  const expectedDeliveryPreview =
    chosenSupplier?.leadTimeDays !== null && chosenSupplier?.leadTimeDays !== undefined
      ? new Date(baseTimestampMs + chosenSupplier.leadTimeDays * 86400000).toLocaleDateString()
      : 'Unknown (lead time not set)';
  const effectiveUnitPrice =
    unitPriceOverride.trim() !== '' && Number.isFinite(Number(unitPriceOverride))
      ? Number(unitPriceOverride)
      : null;
  const estimatedTotal = effectiveUnitPrice !== null ? effectiveUnitPrice * parsedOrdered : null;

  return (
    <div className="page-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#94a3b8' }}>
          <Link to="/purchase-orders" style={{ color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}>Purchase Orders</Link>
          <span>/</span>
          <span style={{ color: '#475569', fontWeight: 500 }}>Create from Forecast</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#475569' }}>Forecast Record:</label>
          <select
            value={selectedPrediction.id}
            onChange={(e) => handleSelectPrediction(e.target.value)}
            className="form-select"
            style={{ width: '320px', padding: '7px 10px', fontSize: '12.5px' }}
          >
            {predictions.map((p) => (
              <option key={p.id} value={p.id}>
                {String(p.forecastDate).slice(0, 10)} · {p.productId} @ {p.storeId} (Rec: {p.recommendedOrderQty}u)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Business Decision Support Panel */}
      <div style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', borderRadius: '14px', padding: '24px 28px', marginBottom: '24px', color: '#ffffff', border: '1px solid #334155' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '14px', marginBottom: '18px' }}>
          <div>
            <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#38bdf8', marginBottom: '4px' }}>
              ML Demand Forecast Decision Support · Ref {selectedPrediction.id}
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, margin: 0 }}>
              {selectedPrediction.product?.name || selectedPrediction.productId} → {selectedPrediction.store?.name || selectedPrediction.storeId}
            </h2>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
              Forecast Date: {String(selectedPrediction.forecastDate).slice(0, 10)} · Model: {selectedPrediction.modelIdentifier}
            </div>
          </div>
          <div style={{ background: 'rgba(13, 148, 136, 0.2)', border: '1px solid rgba(45, 212, 191, 0.4)', borderRadius: '10px', padding: '10px 16px', textAlign: 'right' }}>
            <div style={{ fontSize: '10.5px', textTransform: 'uppercase', color: '#5eead4', fontWeight: 700 }}>ML Recommended Order</div>
            <div style={{ fontSize: '24px', fontWeight: 800, fontFamily: 'var(--font-mono)', color: '#ffffff' }}>
              {mlRecommended} units
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
          {[
            { label: 'Predicted Demand', value: `${selectedPrediction.predictedDemand} u`, sub: 'Random Forest output' },
            { label: 'Inventory at Forecast', value: `${selectedPrediction.currentInventory} u`, sub: liveInventory ? `Live DB now: ${liveInventory.currentStock} u` : 'Snapshot value' },
            { label: 'Effective Safety Stock', value: `${selectedPrediction.safetyStock} u`, sub: selectedPrediction.safetyStockSource },
            { label: 'Manual Adjustment Delta', value: adjustmentDelta === 0 ? '0 u (Unchanged)' : `${adjustmentDelta > 0 ? '+' : ''}${adjustmentDelta} u`, sub: `Confirmed qty: ${parsedOrdered} u` },
          ].map((tile) => (
            <div key={tile.label} style={{ background: 'rgba(255,255,255,0.06)', borderRadius: '10px', padding: '12px 14px', border: '1px solid rgba(255,255,255,0.1)' }}>
              <div style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 600 }}>{tile.label}</div>
              <div style={{ fontSize: '18px', fontWeight: 800, fontFamily: 'var(--font-mono)', marginTop: '4px' }}>{tile.value}</div>
              <div style={{ fontSize: '11px', color: '#cbd5e1', marginTop: '2px' }}>{tile.sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Purchase Order Configuration Form */}
      <div className="chart-card">
        <div className="chart-header">
          <div>
            <div className="chart-title">Select Eligible Supplier & Confirm Order Quantities</div>
            <div className="chart-subtitle">
              Suppliers are filtered strictly by active product-supplier catalog assignments
            </div>
          </div>
        </div>

        {supplierError && (
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '12px 16px', borderRadius: '8px', fontSize: '13px', marginBottom: '16px' }}>
            ⚠️ {supplierError}
          </div>
        )}

        {!supplierLoading && !supplierError && eligibleSuppliers.length === 0 && (
          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', padding: '14px 18px', borderRadius: '8px', fontSize: '13px', marginBottom: '16px' }}>
            No active suppliers are linked to product <strong>{selectedPrediction.productId}</strong>.{' '}
            <Link to="/suppliers" style={{ color: '#1d4ed8', fontWeight: 700 }}>
              Register a supplier & assign this product →
            </Link>
          </div>
        )}

        {submitError && (
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '12px 16px', borderRadius: '8px', fontSize: '13px', marginBottom: '16px' }}>
            ⚠️ {submitError}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">
                Eligible Supplier *
                <span className="form-hint">Sorted by known lead time</span>
              </label>
              <select
                value={selectedSupplierId}
                onChange={(e) => handleSelectSupplier(e.target.value)}
                disabled={supplierLoading || eligibleSuppliers.length === 0}
                className="form-select"
              >
                {eligibleSuppliers.length === 0 && (
                  <option value="" disabled>No eligible suppliers linked</option>
                )}
                {eligibleSuppliers.map((sup) => (
                  <option key={sup.supplierId} value={sup.supplierId}>
                    {sup.supplierName}
                    {sup.leadTimeDays !== null ? ` · ${sup.leadTimeDays}d lead` : ''}
                    {sup.unitPrice !== null ? ` · $${sup.unitPrice.toFixed(2)}` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">
                Confirmed Order Quantity (Units) *
                <span className="form-hint">
                  ML recommendation preserved: {mlRecommended} units
                </span>
              </label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={orderedQuantity}
                onChange={(e) => setOrderedQuantity(e.target.value)}
                className="form-input"
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                Unit Purchase Price ($)
                <span className="form-hint">Defaults from supplier link if known</span>
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={unitPriceOverride}
                onChange={(e) => setUnitPriceOverride(e.target.value)}
                placeholder="Optional / unknown"
                className="form-input"
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                Expected Delivery Date
                <span className="form-hint">Derived from supplier lead time</span>
              </label>
              <input
                type="text"
                readOnly
                value={expectedDeliveryPreview}
                className="form-input"
                style={{ backgroundColor: '#f8fafc', cursor: 'default' }}
              />
            </div>

            <div className="form-group full-width">
              <label className="form-label">Procurement Notes (Optional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Reason for manual adjustment or delivery notes..."
                className="form-input"
              />
            </div>
          </div>

          {/* Review Summary */}
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '16px', marginBottom: '18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '12px', fontSize: '13px' }}>
              <span>
                <strong>ML Recommended:</strong> {mlRecommended} units vs{' '}
                <strong>User Order Qty:</strong> {parsedOrdered} units
              </span>
              <span>
                <strong>Estimated Order Total:</strong>{' '}
                {estimatedTotal !== null ? `$${estimatedTotal.toFixed(2)}` : 'Unknown (no unit price)'}
              </span>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>
              <input
                type="checkbox"
                checked={confirmedReview}
                onChange={(e) => setConfirmedReview(e.target.checked)}
              />
              <span>
                I have reviewed the ML recommendation, inventory level, and selected supplier, and confirm creating this Draft Purchase Order.
              </span>
            </label>
          </div>

          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <button
              type="submit"
              disabled={submitting || supplierLoading || eligibleSuppliers.length === 0 || !confirmedReview}
              className="btn-primary"
              style={{ width: 'auto', padding: '11px 22px' }}
            >
              {submitting ? 'Creating Purchase Order...' : 'Confirm & Create Purchase Order'}
            </button>
            <Link to="/purchase-orders" style={{ fontSize: '13px', color: '#64748b', textDecoration: 'none', fontWeight: 600 }}>
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
