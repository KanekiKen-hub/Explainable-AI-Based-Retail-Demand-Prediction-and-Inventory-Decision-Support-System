import predictionDomain from '../../../shared/prediction-domain.json' with { type: 'json' };
import productCategories from '../../../shared/product-categories.json' with { type: 'json' };

export const TRAINING_DOMAIN = predictionDomain;

const numericFields = [
  ['price', 'price', 'Price'],
  ['competitorPricing', 'competitorPricing', 'Competitor pricing'],
  ['discount', 'discount', 'Discount'],
  ['inventoryLevel', 'inventoryLevel', 'Inventory level'],
];

export function getInitialProductId(requestedProductId) {
  if (requestedProductId === null) return 'P0001';
  return Object.hasOwn(productCategories, requestedProductId)
    ? requestedProductId
    : '';
}

export function getProductCategory(productId) {
  return productCategories[productId];
}

export function forecastDateFeatures(forecastDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(forecastDate || '')) return null;
  const date = new Date(`${forecastDate}T00:00:00.000Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== forecastDate
  ) {
    return null;
  }
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    dayOfWeek: (date.getUTCDay() + 6) % 7,
  };
}

export function validatePredictionInput(formData) {
  const errors = [];
  const warnings = [];
  const values = {};

  if (!Object.hasOwn(productCategories, formData.productId || '')) {
    errors.push(`Unsupported product ID "${formData.productId || ''}".`);
  } else if (productCategories[formData.productId] !== formData.category) {
    errors.push(
      `Product ${formData.productId} must use category ${productCategories[formData.productId]}.`,
    );
  }

  for (const [field, domainField, label] of numericFields) {
    const rawValue = formData[field];
    const value = Number(rawValue);
    const bounds = predictionDomain.numericBounds[domainField];
    if (
      rawValue === '' ||
      (typeof rawValue === 'string' && rawValue.trim() === '') ||
      rawValue === null ||
      rawValue === undefined ||
      typeof rawValue === 'boolean' ||
      !Number.isFinite(value)
    ) {
      errors.push(`${label} must be a finite number.`);
      continue;
    }
    if (value < bounds.min || value > bounds.max) {
      errors.push(
        `${label} must be between ${bounds.min} and ${bounds.max}, inclusive training-data bounds.`,
      );
      continue;
    }
    if (field === 'inventoryLevel' && !Number.isInteger(value)) {
      errors.push('Inventory level must be a whole number of units.');
      continue;
    }
    values[field] = value;
    if (value < bounds.warningLow || value > bounds.warningHigh) {
      warnings.push(
        `${label} is outside the central 98% of training values but remains within the observed training range.`,
      );
    }
  }

  const safetyStockRaw = formData.safetyStock;
  if (
    safetyStockRaw !== null &&
    safetyStockRaw !== undefined &&
    !(typeof safetyStockRaw === 'string' && safetyStockRaw.trim() === '')
  ) {
    const safetyStock = Number(safetyStockRaw);
    if (
      typeof safetyStockRaw === 'boolean' ||
      !Number.isFinite(safetyStock) ||
      safetyStock < 0
    ) {
      errors.push('Safety stock must be a finite, non-negative number.');
    } else {
      values.safetyStock = safetyStock;
    }
  }

  const forecastDate = formData.forecastDate;
  if (
    !forecastDate ||
    forecastDate < predictionDomain.dateRange.min ||
    forecastDate > predictionDomain.dateRange.max
  ) {
    errors.push(
      `Forecast date must be between ${predictionDomain.dateRange.min} and ${predictionDomain.dateRange.max}, the training date range.`,
    );
  } else {
    const dateFeatures = forecastDateFeatures(forecastDate);
    if (!dateFeatures) {
      errors.push('Forecast date must be a valid calendar date.');
    } else {
      values.dateFeatures = dateFeatures;
    }
  }

  if (
    values.price !== undefined &&
    values.discount !== undefined &&
    values.competitorPricing !== undefined
  ) {
    const derivedValues = {
      effectivePrice:
        values.price * (1 - values.discount / 100),
      competitivePriceDifference:
        values.price * (1 - values.discount / 100) - values.competitorPricing,
    };
    for (const [field, value] of Object.entries(derivedValues)) {
      const bounds = predictionDomain.numericBounds[field];
      if (value < bounds.min || value > bounds.max) {
        errors.push(
          `${field} (${value.toFixed(2)}) is outside its observed training range (${bounds.min} to ${bounds.max}).`,
        );
      }
    }
  }

  return { errors, warnings, values };
}
