export type ShapEffect = 'increases' | 'decreases' | 'no_change';

export interface ValidatedShapFeature {
  feature: string;
  featureValue: number;
  shapValue: number;
  effect: ShapEffect;
}

export interface ValidatedShapExplanation {
  baseValue: number;
  features: ValidatedShapFeature[];
}

const VALID_EFFECTS = new Set<ShapEffect>([
  'increases',
  'decreases',
  'no_change',
]);

/**
 * Validates and sanitizes an explanation payload before PostgreSQL JSONB persistence
 * or historical retrieval, rejecting NaN/Infinity, duplicates, and malformed entries.
 */
export function validateAndSanitizeExplanation(
  raw: unknown,
): ValidatedShapExplanation {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Explanation payload must be a JSON object.');
  }

  const candidate = raw as Record<string, unknown>;
  if (
    typeof candidate.baseValue !== 'number' ||
    !Number.isFinite(candidate.baseValue)
  ) {
    throw new Error('Explanation baseValue must be a finite number.');
  }

  if (!Array.isArray(candidate.features)) {
    throw new Error('Explanation features must be an array.');
  }

  const seenFeatures = new Set<string>();
  const sanitizedFeatures: ValidatedShapFeature[] = [];

  for (const entry of candidate.features) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error('Each SHAP feature entry must be an object.');
    }

    const row = entry as Record<string, unknown>;
    if (typeof row.feature !== 'string' || row.feature.trim().length === 0) {
      throw new Error('Each SHAP feature entry requires a non-empty feature name.');
    }
    const featureName = row.feature.trim();
    if (seenFeatures.has(featureName)) {
      throw new Error(`Duplicate SHAP feature "${featureName}" detected.`);
    }
    seenFeatures.add(featureName);

    if (
      typeof row.featureValue !== 'number' ||
      !Number.isFinite(row.featureValue)
    ) {
      throw new Error(`Invalid featureValue for SHAP feature "${featureName}".`);
    }
    if (typeof row.shapValue !== 'number' || !Number.isFinite(row.shapValue)) {
      throw new Error(`Invalid shapValue for SHAP feature "${featureName}".`);
    }
    if (
      typeof row.effect !== 'string' ||
      !VALID_EFFECTS.has(row.effect as ShapEffect)
    ) {
      throw new Error(`Invalid effect for SHAP feature "${featureName}".`);
    }

    sanitizedFeatures.push({
      feature: featureName,
      featureValue: row.featureValue,
      shapValue: row.shapValue,
      effect: row.effect as ShapEffect,
    });
  }

  return {
    baseValue: candidate.baseValue,
    features: sanitizedFeatures,
  };
}
