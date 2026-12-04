export function parsePredictionIdFromSearch(search) {
  if (!search) return null;
  const params = new URLSearchParams(search);
  const raw = params.get('predictionId');
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function formatShapFeatureValue(value) {
  return Number(value).toLocaleString(undefined, {
    maximumFractionDigits: 4,
  });
}

export function summarizeShapDrivers(explanation, topN = 4) {
  if (!explanation || !Array.isArray(explanation.features)) {
    return {
      positiveDrivers: [],
      negativeDrivers: [],
      positiveSentences: [],
      negativeSentences: [],
    };
  }

  const validFeatures = explanation.features.filter(
    (item) =>
      item &&
      typeof item.feature === 'string' &&
      typeof item.shapValue === 'number' &&
      Number.isFinite(item.shapValue) &&
      typeof item.featureValue === 'number' &&
      Number.isFinite(item.featureValue),
  );

  const positiveDrivers = validFeatures
    .filter((f) => f.shapValue > 0)
    .sort((a, b) => b.shapValue - a.shapValue)
    .slice(0, topN);

  const negativeDrivers = validFeatures
    .filter((f) => f.shapValue < 0)
    .sort((a, b) => a.shapValue - b.shapValue)
    .slice(0, topN);

  const positiveSentences = positiveDrivers.map(
    (f) =>
      `${f.feature} (value ${formatShapFeatureValue(f.featureValue)}) pushed the forecast higher by +${formatShapFeatureValue(f.shapValue)} units.`,
  );

  const negativeSentences = negativeDrivers.map(
    (f) =>
      `${f.feature} (value ${formatShapFeatureValue(f.featureValue)}) pulled the forecast lower by ${formatShapFeatureValue(f.shapValue)} units.`,
  );

  return {
    positiveDrivers,
    negativeDrivers,
    positiveSentences,
    negativeSentences,
  };
}

export function resolveExplainabilityViewState({
  predictionId,
  loading,
  error,
  errorStatus,
  fetchedData,
  ephemeralPrediction,
}) {
  if (predictionId) {
    if (loading) {
      return { status: 'loading' };
    }
    if (error) {
      if (errorStatus === 404) {
        return { status: 'not_found', message: error };
      }
      return { status: 'error', message: error };
    }
    if (!fetchedData) {
      return { status: 'error', message: 'Explanation response was empty.' };
    }
    if (!fetchedData.explanationAvailable || !fetchedData.explanation) {
      return {
        status: 'unavailable',
        record: fetchedData,
        message:
          fetchedData.statusMessage ||
          'No persisted SHAP explanation is available for this prediction record.',
      };
    }
    return {
      status: 'available',
      source: 'persisted',
      record: fetchedData,
      explanation: fetchedData.explanation,
    };
  }

  if (ephemeralPrediction && ephemeralPrediction.explanation) {
    return {
      status: 'available',
      source: 'ephemeral',
      record: {
        predictionId: ephemeralPrediction.predictionId ?? null,
        predictedDemand: ephemeralPrediction.predictedDemand,
        recommendedOrderQty: ephemeralPrediction.recommendedOrderQuantity,
      },
      explanation: ephemeralPrediction.explanation,
    };
  }

  return { status: 'empty' };
}
