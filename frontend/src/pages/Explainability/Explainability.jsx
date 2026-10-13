import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import ShapChart from '../../components/charts/ShapChart';

export default function Explainability() {
  const location = useLocation();
  const prediction = location.state?.prediction;
  const explanation = prediction?.explanation;

  if (!prediction) {
    return (
      <div className="page-container">
        <div className="section-title" style={{ marginBottom: '16px' }}>
          <div className="section-bar" />
          <span>Prediction Explainability</span>
        </div>
        <div className="xai-notice" role="status">
          Run a demand prediction to see SHAP explanations for its actual input.
          <Link to="/forecast" style={{ marginLeft: '8px', color: '#1d4ed8', fontWeight: 700 }}>
            Go to Demand Forecast
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="section-title" style={{ marginBottom: '16px' }}>
        <div className="section-bar" />
        <span>Prediction Explainability</span>
      </div>

      <div
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          padding: '22px',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '24px',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '18px 20px',
            marginBottom: '20px',
            borderRadius: '10px',
            color: '#ffffff',
            background: 'linear-gradient(135deg, #090d16 0%, #1e293b 100%)',
          }}
        >
          <div>
            <div style={{ color: '#94a3b8', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase' }}>
              Predicted demand · Random Forest
            </div>
            <div style={{ color: '#38bdf8', fontSize: '32px', fontWeight: 800, fontFamily: 'var(--font-mono)' }}>
              {Number(prediction.predictedDemand).toLocaleString()} units
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ color: '#94a3b8', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase' }}>
              SHAP baseline
            </div>
            <div style={{ fontSize: '20px', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
              {Number.isFinite(explanation?.baseValue) ? Number(explanation.baseValue).toFixed(2) : 'Unavailable'} units
            </div>
          </div>
        </div>

        {Array.isArray(explanation?.features) && explanation.features.length > 0 ? (
          <>
            <p style={{ color: '#64748b', fontSize: '13px', lineHeight: 1.6, margin: '0 0 16px' }}>
              Contributions are computed for the exact preprocessed feature row used for this prediction.
              Positive values increase the model output relative to its baseline; negative values decrease it.
            </p>
            <ShapChart
              factors={explanation.features}
              predictedDemand={prediction.predictedDemand}
            />
          </>
        ) : (
          <div className="xai-notice" role="alert">
            This prediction response does not contain SHAP contributions. Run a new prediction after confirming the ML service is available.
            <Link to="/forecast" style={{ marginLeft: '8px', color: '#1d4ed8', fontWeight: 700 }}>
              Run prediction
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
