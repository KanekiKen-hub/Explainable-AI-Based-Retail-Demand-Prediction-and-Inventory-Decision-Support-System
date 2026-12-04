import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

interface NumericBounds {
  min: number;
  max: number;
  warningLow: number;
  warningHigh: number;
}

interface PredictionDomain {
  numericBounds: Record<string, NumericBounds>;
  dateRange: {
    min: string;
    max: string;
  };
}

const sharedPath = (name: string) =>
  fileURLToPath(new URL(`../../../shared/${name}`, import.meta.url));

export const PREDICTION_DOMAIN: PredictionDomain = JSON.parse(
  readFileSync(sharedPath('prediction-domain.json'), 'utf-8'),
);

export const PRODUCT_CATEGORIES: Record<string, string> = JSON.parse(
  readFileSync(sharedPath('product-categories.json'), 'utf-8'),
);
