import React from 'react';
import { Link } from 'react-router-dom';
import StatusBadge from '../common/StatusBadge';

export default function PredictionResult({ result }) {
  if (!result) {
    return (
      <div className="result-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '380px', textAlign: 'center', color: '#64748b' }}>
        <div style={{ width: '56px', height: '56px', borderRadius: '50%', backgroundColor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '16px' }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="20" x2="18" y2="10" />
            <line x1="12" y1="20" x2="12" y2="4" />
            <line x1="6" y1="20" x2="6" y2="14" />
          </svg>
        </div>
        <h4 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>
          Awaiting Prediction Input
        </h4>
        <p style={{ fontSize: '13px', maxWidth: '300px' }}>
          Select your store and product parameters on the left and click "Run AI Demand Prediction" to generate real-time forecasts.
        </p>
      </div>
    );
  }

  const {
    predictedDemand,
    currentInventory,
    safetyStock,
    recommendedOrderQuantity,
    inventoryStatus,
    effectivePrice,
    competitivePriceDiff,
    safetyStockMethod,
    safetyStockAssumption,
  } = result;

  return (
    <div className="result-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <div>
          <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
            Forecast & Decision Output
          </h3>
          <span style={{ fontSize: '12px', color: '#64748b' }}>
            Decision engine uses {safetyStock} units of safety stock
          </span>
        </div>
        <StatusBadge status={inventoryStatus} />
      </div>

      {/* Main Forecast Metrics Hero */}
      <div className="result-hero">
        <div className="result-hero-row">
          <div>
            <span style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.06em', color: '#94a3b8', fontWeight: 600 }}>
              Forecasted Unit Demand
            </span>
            <div className="result-big-val">{predictedDemand.toLocaleString()} <span style={{ fontSize: '18px', fontWeight: 500, color: '#94a3b8' }}>Units</span></div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>Effective Unit Price</span>
            <strong style={{ fontSize: '20px', color: '#ffffff', fontFamily: 'var(--font-mono)' }}>${effectivePrice}</strong>
          </div>
        </div>

        <div style={{ fontSize: '12px', color: '#cbd5e1', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.1)', display: 'flex', justifyContent: 'space-between' }}>
          <span>Current On-Hand Stock: <strong>{currentInventory} units</strong></span>
          <span>Safety Stock Buffer: <strong>{safetyStock} units</strong></span>
        </div>
      </div>

      {/* Inventory Order Recommendation Box */}
      {safetyStockMethod && (
        <div style={{ marginBottom: '12px', fontSize: '12px', color: '#64748b' }}>
          Safety stock source:
          {' '}{safetyStockAssumption}
        </div>
      )}
      <div className="result-order-box">
        <div>
          <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: '#0d9488', letterSpacing: '0.05em' }}>
            Recommended Procurement Order
          </div>
          <div style={{ fontSize: '26px', fontWeight: 800, color: '#0f172a', fontFamily: 'var(--font-mono)' }}>
            {recommendedOrderQuantity > 0 ? (
              <span>+{recommendedOrderQuantity.toLocaleString()} Units</span>
            ) : (
              <span style={{ color: '#10b981' }}>0 Units (Adequate Stock)</span>
            )}
          </div>
        </div>
        <div style={{ textAlign: 'right', fontSize: '12px', color: '#64748b' }}>
          Formula:<br />
          <code>ceil(max(0, Raw Demand + Raw Buffer - Stock))</code>
          <br />
          <span>Raw fractional values are used; only the order quantity is rounded up.</span>
        </div>
      </div>

      {/* Pricing Comparison Metrics */}
      <div className="result-metrics-grid">
        <div className="metric-tile">
          <span className="metric-tile-title">Competitive Price Variance</span>
          <div className="metric-tile-val" style={{ color: competitivePriceDiff <= 0 ? '#10b981' : '#ef4444' }}>
            {competitivePriceDiff <= 0 ? `$${Math.abs(competitivePriceDiff).toFixed(2)} Cheaper` : `$${competitivePriceDiff.toFixed(2)} Higher`}
          </div>
        </div>
        <div className="metric-tile">
          <span className="metric-tile-title">Inventory Health Ratio</span>
          <div className="metric-tile-val">
            {(currentInventory / (predictedDemand + safetyStock)).toFixed(2)}x Coverage
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center', marginTop: '16px' }}>
        <Link
          to={
            result.predictionId
              ? `/explainability?predictionId=${encodeURIComponent(result.predictionId)}`
              : '/explainability'
          }
          state={{ prediction: result }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            color: '#1d4ed8',
            fontSize: '13px',
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          View this prediction’s SHAP explanation →
        </Link>
        {result.predictionId && (
          <Link
            to={`/purchase-orders/new?predictionId=${encodeURIComponent(result.predictionId)}`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 14px',
              borderRadius: '8px',
              background: '#0d9488',
              color: '#ffffff',
              fontSize: '12.5px',
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            Create Purchase Order →
          </Link>
        )}
      </div>
    </div>
  );
}
