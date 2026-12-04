import assert from 'node:assert/strict';
import test from 'node:test';
import {
  parsePredictionIdFromSearch,
  resolveExplainabilityViewState,
  summarizeShapDrivers,
} from './explainabilityHelpers.js';

test('parsePredictionIdFromSearch extracts trimmed predictionId or returns null', () => {
  assert.equal(parsePredictionIdFromSearch('?predictionId=pred-123'), 'pred-123');
  assert.equal(parsePredictionIdFromSearch('?predictionId=%20pred-99%20&other=1'), 'pred-99');
  assert.equal(parsePredictionIdFromSearch('?predictionId=   '), null);
  assert.equal(parsePredictionIdFromSearch(''), null);
});

test('summarizeShapDrivers separates positive and negative drivers using raw SHAP values', () => {
  const summary = summarizeShapDrivers(
    {
      baseValue: 80,
      features: [
        { feature: 'Price', featureValue: 15.75, shapValue: -4.5, effect: 'decreases' },
        { feature: 'Promotion', featureValue: 1, shapValue: 14.2, effect: 'increases' },
        { feature: 'Festival_Period', featureValue: 1, shapValue: 8.1, effect: 'increases' },
        { feature: 'Epidemic', featureValue: 0, shapValue: 0, effect: 'no_change' },
      ],
    },
    3,
  );

  assert.equal(summary.positiveDrivers.length, 2);
  assert.equal(summary.positiveDrivers[0].feature, 'Promotion');
  assert.equal(summary.negativeDrivers.length, 1);
  assert.equal(summary.negativeDrivers[0].feature, 'Price');
  assert.match(summary.positiveSentences[0], /\+14\.2 units/);
  assert.match(summary.negativeSentences[0], /-4\.5 units/);
});

test('resolveExplainabilityViewState handles persisted, legacy missing, 404, error, loading, and empty states', () => {
  assert.deepEqual(
    resolveExplainabilityViewState({
      predictionId: 'p1',
      loading: true,
    }),
    { status: 'loading' },
  );

  assert.equal(
    resolveExplainabilityViewState({
      predictionId: 'missing',
      loading: false,
      error: 'Prediction missing was not found.',
      errorStatus: 404,
    }).status,
    'not_found',
  );

  assert.equal(
    resolveExplainabilityViewState({
      predictionId: 'p1',
      loading: false,
      error: 'Network error',
      errorStatus: null,
    }).status,
    'error',
  );

  const unavailable = resolveExplainabilityViewState({
    predictionId: 'legacy-1',
    loading: false,
    fetchedData: {
      predictionId: 'legacy-1',
      explanationAvailable: false,
      explanation: null,
      statusMessage: 'No SHAP snapshot stored.',
    },
  });
  assert.equal(unavailable.status, 'unavailable');

  const available = resolveExplainabilityViewState({
    predictionId: 'p1',
    loading: false,
    fetchedData: {
      predictionId: 'p1',
      predictedDemand: 100.25,
      explanationAvailable: true,
      explanation: { baseValue: 80, features: [] },
    },
  });
  assert.equal(available.status, 'available');
  assert.equal(available.source, 'persisted');

  assert.equal(
    resolveExplainabilityViewState({
      predictionId: null,
      loading: false,
      ephemeralPrediction: null,
    }).status,
    'empty',
  );
});
