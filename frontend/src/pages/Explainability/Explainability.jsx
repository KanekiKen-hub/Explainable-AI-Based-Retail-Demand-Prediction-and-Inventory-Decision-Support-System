import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import ShapChart from '../../components/charts/ShapChart';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import {
  formatShapFeatureValue,
  parsePredictionIdFromSearch,
  resolveExplainabilityViewState,
  summarizeShapDrivers,
} from './explainabilityHelpers';

export default function Explainability() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const predictionIdParam = parsePredictionIdFromSearch(location.search);
  const ephemeralPrediction = location.state?.prediction ?? null;

  const [historyList, setHistoryList] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [fetchState, setFetchState] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  const retryLoad = useCallback(() => {
    setFetchState(null);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadHistoryOptions() {
      const res = await api.getPredictionHistory({ limit: 25 });
      if (cancelled) return;
      if (res.success) {
        setHistoryList(res.data?.items || []);
      }
      setHistoryLoading(false);
    }
    loadHistoryOptions();
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  useEffect(() => {
    if (!predictionIdParam) return undefined;

    let cancelled = false;
    async function loadExplanation() {
      const res = await api.getPredictionExplanation(predictionIdParam);
      if (cancelled) return;
      if (res.success && res.data) {
        setFetchState({
          predictionId: predictionIdParam,
          data: res.data,
          error: null,
          errorStatus: null,
        });
      } else {
        setFetchState({
          predictionId: predictionIdParam,
          data: null,
          error: res.error || 'Unable to load persisted explanation.',
          errorStatus: res.status ?? null,
        });
      }
    }
    loadExplanation();
    return () => {
      cancelled = true;
    };
  }, [predictionIdParam, reloadTick]);

  const handleSelectPrediction = (nextId) => {
    if (!nextId) {
      searchParams.delete('predictionId');
      setSearchParams(searchParams);
      return;
    }
    setFetchState(null);
    setSearchParams({ predictionId: nextId });
  };

  const isLoadingExplanation = Boolean(
    predictionIdParam && (!fetchState || fetchState.predictionId !== predictionIdParam),
  );
  const activeFetch =
    fetchState && fetchState.predictionId === predictionIdParam ? fetchState : null;

  const viewState = resolveExplainabilityViewState({
    predictionId: predictionIdParam,
    loading: isLoadingExplanation,
    error: activeFetch?.error ?? null,
    errorStatus: activeFetch?.errorStatus ?? null,
    fetchedData: activeFetch?.data ?? null,
    ephemeralPrediction,
  });

  if (viewState.status === 'loading') {
    return <LoadingSpinner message="Loading persisted SHAP explanation..." />;
  }

  const record = viewState.record || null;
  const explanation = viewState.explanation || null;
  const drivers = summarizeShapDrivers(explanation, 4);

  return (
    <div className="page-container">
      {/* Header Toolbar & Saved Prediction Switcher */}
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
        <div className="section-title" style={{ marginBottom: 0 }}>
          <div className="section-bar" />
          <span>Prediction Explainability (TreeExplainer SHAP)</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <label
            htmlFor="explain-prediction-select"
            style={{ fontSize: '12.5px', fontWeight: 600, color: '#475569' }}
          >
            Persisted Forecast:
          </label>
          <select
            id="explain-prediction-select"
            value={predictionIdParam || ''}
            onChange={(e) => handleSelectPrediction(e.target.value)}
            disabled={historyLoading}
            className="form-select"
            style={{ width: '320px', padding: '7px 10px', fontSize: '12.5px' }}
          >
            <option value="">
              {historyLoading
                ? 'Loading forecasts...'
                : historyList.length === 0
                  ? 'No saved forecasts yet'
                  : 'Select a saved prediction...'}
            </option>
            {historyList.map((item) => (
              <option key={item.id} value={item.id}>
                {String(item.forecastDate).slice(0, 10)} · {item.productId} @ {item.storeId} · {item.predictedDemand} u
                {item.hasExplanation ? '' : ' (No SHAP)'}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Not Found State */}
      {viewState.status === 'not_found' && (
        <div
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '12px',
            padding: '24px',
          }}
        >
          <div style={{ fontWeight: 700, color: '#b91c1c', marginBottom: '6px' }}>
            Prediction Record Not Found
          </div>
          <div style={{ fontSize: '13.5px', color: '#64748b', marginBottom: '14px' }}>
            {viewState.message}
          </div>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <Link to="/forecast" style={{ color: '#2563eb', fontWeight: 700, fontSize: '13px', textDecoration: 'none' }}>
              Go to Demand Forecast →
            </Link>
          </div>
        </div>
      )}

      {/* Error State with Retry */}
      {viewState.status === 'error' && (
        <div
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '12px',
            padding: '24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '16px',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ fontWeight: 700, color: '#b91c1c', marginBottom: '4px' }}>
              Failed to Load Explanation
            </div>
            <div style={{ fontSize: '13.5px', color: '#64748b' }}>{viewState.message}</div>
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
      )}

      {/* Empty No Selection State */}
      {viewState.status === 'empty' && (
        <div className="chart-card" style={{ textAlign: 'center', padding: '40px 24px' }}>
          <h3 style={{ fontSize: '17px', fontWeight: 700, color: '#0f172a', marginBottom: '8px' }}>
            Select a Forecast to Inspect SHAP Feature Contributions
          </h3>
          <p style={{ fontSize: '13.5px', color: '#64748b', maxWidth: '520px', margin: '0 auto 18px', lineHeight: 1.6 }}>
            Choose a persisted prediction from the selector above, or run a new scenario forecast to persist and inspect genuine TreeExplainer SHAP values.
          </p>
          <Link to="/forecast" className="btn-primary" style={{ width: 'auto', display: 'inline-flex', padding: '10px 20px', textDecoration: 'none' }}>
            Open Demand Forecast →
          </Link>
        </div>
      )}

      {/* Prediction Summary + Available / Unavailable Explanation */}
      {(viewState.status === 'available' || viewState.status === 'unavailable') && record && (
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '12px',
            padding: '22px',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          {/* Dark Hero Header */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '24px',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '18px 22px',
              marginBottom: '20px',
              borderRadius: '10px',
              color: '#ffffff',
              background: 'linear-gradient(135deg, #090d16 0%, #1e293b 100%)',
            }}
          >
            <div>
              <div style={{ color: '#94a3b8', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase' }}>
                Predicted demand · {record.modelIdentifier || 'Random Forest'}
              </div>
              <div style={{ color: '#38bdf8', fontSize: '30px', fontWeight: 800, fontFamily: 'var(--font-mono)' }}>
                {Number(record.predictedDemand).toLocaleString()} units
              </div>
              {(record.productId || record.storeId) && (
                <div style={{ fontSize: '12.5px', color: '#cbd5e1', marginTop: '4px' }}>
                  {record.product?.name || record.productId} ({record.productId}) →{' '}
                  {record.store?.name || record.storeId} ({record.storeId})
                  {record.forecastDate ? ` · Forecast ${String(record.forecastDate).slice(0, 10)}` : ''}
                </div>
              )}
              {record.predictionId && (
                <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px', fontFamily: 'var(--font-mono)' }}>
                  Prediction ID: {record.predictionId}
                  {record.createdAt ? ` · Saved ${new Date(record.createdAt).toLocaleString()}` : ''}
                </div>
              )}
            </div>

            <div style={{ textAlign: 'right' }}>
              <div style={{ color: '#94a3b8', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase' }}>
                SHAP Baseline (Expected Value)
              </div>
              <div style={{ fontSize: '20px', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                {Number.isFinite(explanation?.baseValue)
                  ? `${formatShapFeatureValue(explanation.baseValue)} units`
                  : 'Unavailable'}
              </div>
              {record.recommendedOrderQty !== undefined && record.recommendedOrderQty !== null && (
                <div style={{ fontSize: '12px', color: '#5eead4', marginTop: '4px', fontFamily: 'var(--font-mono)' }}>
                  Recommended Order: +{record.recommendedOrderQty} units
                </div>
              )}
            </div>
          </div>

          {viewState.status === 'unavailable' ? (
            <div
              role="status"
              style={{
                background: '#fffbeb',
                border: '1px solid #fde68a',
                color: '#92400e',
                padding: '16px 18px',
                borderRadius: '8px',
                fontSize: '13.5px',
                lineHeight: 1.5,
              }}
            >
              <strong>SHAP Explanation Not Available:</strong> {viewState.message}{' '}
              {record.productId && (
                <Link
                  to={`/forecast?productId=${encodeURIComponent(record.productId)}`}
                  style={{ marginLeft: '6px', color: '#1d4ed8', fontWeight: 700 }}
                >
                  Run a new forecast to generate & store SHAP values →
                </Link>
              )}
            </div>
          ) : (
            <>
              <p style={{ color: '#64748b', fontSize: '13px', lineHeight: 1.6, margin: '0 0 16px' }}>
                Contributions below are preserved from the exact preprocessed feature vector evaluated by TreeExplainer for this prediction.
                Positive values pushed the Random Forest output above its expected baseline ({formatShapFeatureValue(explanation.baseValue)} units); negative values pulled it downward.
              </p>

              {/* Plain-English Summary Derived From Actual Raw SHAP Values */}
              {(drivers.positiveSentences.length > 0 || drivers.negativeSentences.length > 0) && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                    gap: '14px',
                    marginBottom: '20px',
                    padding: '14px 16px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '11.5px', fontWeight: 700, textTransform: 'uppercase', color: '#059669', marginBottom: '6px' }}>
                      Top Upward Drivers (Summary of Raw SHAP)
                    </div>
                    {drivers.positiveSentences.length === 0 ? (
                      <div style={{ fontSize: '12.5px', color: '#64748b' }}>No features pushed the forecast higher.</div>
                    ) : (
                      <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', color: '#334155', lineHeight: 1.55 }}>
                        {drivers.positiveSentences.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div>
                    <div style={{ fontSize: '11.5px', fontWeight: 700, textTransform: 'uppercase', color: '#dc2626', marginBottom: '6px' }}>
                      Top Downward Drivers (Summary of Raw SHAP)
                    </div>
                    {drivers.negativeSentences.length === 0 ? (
                      <div style={{ fontSize: '12.5px', color: '#64748b' }}>No features pulled the forecast lower.</div>
                    ) : (
                      <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', color: '#334155', lineHeight: 1.55 }}>
                        {drivers.negativeSentences.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}

              <ShapChart
                factors={explanation.features}
                predictedDemand={record.predictedDemand}
              />

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', marginTop: '20px', paddingTop: '16px', borderTop: '1px solid #f1f5f9' }}>
                {record.predictionId && (
                  <Link
                    to={`/purchase-orders/new?predictionId=${encodeURIComponent(record.predictionId)}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '8px 14px',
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
                <Link
                  to={record.productId ? `/forecast?productId=${encodeURIComponent(record.productId)}` : '/forecast'}
                  style={{ fontSize: '13px', fontWeight: 600, color: '#2563eb', textDecoration: 'none' }}
                >
                  Back to Demand Forecast →
                </Link>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
