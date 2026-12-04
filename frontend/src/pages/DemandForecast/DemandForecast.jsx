import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import PredictionForm from '../../components/prediction/PredictionForm';
import PredictionResult from '../../components/prediction/PredictionResult';

export default function DemandForecast() {
  const [predictionResult, setPredictionResult] = useState(null);
  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState(null);
  const [historyTick, setHistoryTick] = useState(0);

  const triggerHistoryReload = useCallback(() => {
    setHistoryLoading(true);
    setHistoryError(null);
    setHistoryTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchHistory() {
      const res = await api.getPredictionHistory({ limit: 10 });
      if (cancelled) return;
      if (res.success) {
        setHistoryItems(res.data?.items || []);
      } else {
        setHistoryError(res.error || 'Unable to load prediction history.');
      }
      setHistoryLoading(false);
    }
    fetchHistory();
    return () => {
      cancelled = true;
    };
  }, [historyTick]);

  const handlePredictionResult = (result) => {
    setPredictionResult(result);
    if (result) {
      triggerHistoryReload();
    }
  };

  return (
    <div className="page-container">
      <div className="prediction-layout" style={{ marginBottom: '28px' }}>
        <PredictionForm onPredictionResult={handlePredictionResult} />
        <PredictionResult result={predictionResult} />
      </div>

      {/* Persisted Prediction History */}
      <div className="chart-card">
        <div className="chart-header">
          <div>
            <div className="chart-title">Recent Persisted Forecasts</div>
            <div className="chart-subtitle">
              Saved forecast snapshots from PostgreSQL prediction history
            </div>
          </div>
          <button
            type="button"
            onClick={triggerHistoryReload}
            style={{
              padding: '6px 12px',
              borderRadius: '6px',
              border: '1px solid #e2e8f0',
              background: '#ffffff',
              color: '#475569',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Refresh
          </button>
        </div>

        {historyLoading ? (
          <div style={{ padding: '24px', textAlign: 'center', fontSize: '13px', color: '#64748b' }}>
            Loading prediction history...
          </div>
        ) : historyError ? (
          <div
            style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '8px',
              padding: '14px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              fontSize: '13px',
              color: '#b91c1c',
            }}
          >
            <span>{historyError}</span>
            <button
              type="button"
              onClick={triggerHistoryReload}
              style={{
                padding: '5px 12px',
                borderRadius: '6px',
                border: '1px solid #fca5a5',
                background: '#ffffff',
                color: '#b91c1c',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Retry
            </button>
          </div>
        ) : historyItems.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', fontSize: '13px', color: '#94a3b8' }}>
            No persisted forecasts yet. Run a prediction above to save a snapshot.
          </div>
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Forecast Date</th>
                  <th>Product</th>
                  <th>Store</th>
                  <th style={{ textAlign: 'right' }}>Demand</th>
                  <th style={{ textAlign: 'right' }}>Stock</th>
                  <th style={{ textAlign: 'right' }}>Safety Stock</th>
                  <th style={{ textAlign: 'right' }}>Order Qty</th>
                  <th>Recorded</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {historyItems.map((item) => (
                  <tr key={item.id}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '12.5px', whiteSpace: 'nowrap' }}>
                      {String(item.forecastDate).slice(0, 10)}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>
                        {item.product?.name || item.productId}
                      </div>
                      <div style={{ fontSize: '11px', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>
                        {item.productId}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>
                        {item.store?.name || item.storeId}
                      </div>
                      <div style={{ fontSize: '11px', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>
                        {item.storeId}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {Number(item.predictedDemand).toLocaleString()} u
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
                      {item.currentInventory} u
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
                      {Number(item.safetyStock)} u
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, whiteSpace: 'nowrap', color: item.recommendedOrderQty > 0 ? '#b91c1c' : '#10b981' }}>
                      {item.recommendedOrderQty > 0 ? `+${item.recommendedOrderQty} u` : '0 u'}
                    </td>
                    <td style={{ fontSize: '12px', color: '#64748b' }}>
                      {new Date(item.createdAt).toLocaleString()}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: '8px', alignItems: 'center' }}>
                        <Link
                          to={`/explainability?predictionId=${encodeURIComponent(item.id)}`}
                          style={{
                            display: 'inline-block',
                            padding: '5px 10px',
                            borderRadius: '6px',
                            background: item.hasExplanation ? '#f5f3ff' : '#f8fafc',
                            border: item.hasExplanation ? '1px solid #ddd6fe' : '1px solid #e2e8f0',
                            color: item.hasExplanation ? '#6d28d9' : '#64748b',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            textDecoration: 'none',
                          }}
                        >
                          {item.hasExplanation ? 'SHAP' : 'Details'}
                        </Link>
                        <Link
                          to={`/purchase-orders/new?predictionId=${encodeURIComponent(item.id)}`}
                          style={{
                            display: 'inline-block',
                            padding: '5px 10px',
                            borderRadius: '6px',
                            background: '#eff6ff',
                            border: '1px solid #bfdbfe',
                            color: '#1d4ed8',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            textDecoration: 'none',
                          }}
                        >
                          Create PO
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
