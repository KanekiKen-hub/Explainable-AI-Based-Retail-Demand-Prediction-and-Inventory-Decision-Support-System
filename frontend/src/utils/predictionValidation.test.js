import assert from 'node:assert/strict';
import test from 'node:test';
import predictionDomain from '../../../shared/prediction-domain.json' with { type: 'json' };
import {
  forecastDateFeatures,
  getInitialProductId,
  validatePredictionInput,
} from './predictionValidation.js';
import { PRODUCTS } from './constants.js';

const validInput = {
  productId: 'P0001',
  category: 'Electronics',
  price: 100,
  competitorPricing: 100,
  discount: 10,
  inventoryLevel: 50,
  safetyStock: '',
  forecastDate: predictionDomain.dateRange.max,
};

test('valid product query IDs are preserved and unsupported IDs do not default', () => {
  assert.equal(getInitialProductId('P0001'), 'P0001');
  assert.equal(getInitialProductId('P0002'), 'P0002');
  assert.equal(getInitialProductId('P9999'), '');
  assert.equal(getInitialProductId(''), '');
  assert.equal(getInitialProductId(null), 'P0001');
});

test('accepts inclusive training boundaries and warns without rejecting percentile outliers', () => {
  const input = {
    ...validInput,
    price: 200,
    competitorPricing: 200,
    discount: predictionDomain.numericBounds.discount.max,
    inventoryLevel: predictionDomain.numericBounds.inventoryLevel.max,
    forecastDate: predictionDomain.dateRange.min,
  };
  const result = validatePredictionInput(input);
  assert.deepEqual(result.errors, []);
  assert.ok(result.warnings.some((warning) => warning.includes('Price')));
  assert.equal(result.values.dateFeatures.year, 2022);
});

test('rejects values outside training bounds and inconsistent catalog categories', () => {
  const outsidePrice = validatePredictionInput({
    ...validInput,
    price: predictionDomain.numericBounds.price.max + 0.01,
  });
  assert.ok(outsidePrice.errors.some((error) => error.includes('Price must be between')));

  const wrongCategory = validatePredictionInput({
    ...validInput,
    category: 'Groceries',
  });
  assert.ok(wrongCategory.errors.some((error) => error.includes('must use category Electronics')));
});

test('rejects blank required numbers and treats blank optional safety stock as omitted', () => {
  const result = validatePredictionInput({
    ...validInput,
    inventoryLevel: ' ',
    safetyStock: ' ',
  });
  assert.ok(result.errors.some((error) => error.includes('Inventory level must be a finite number')));
  assert.equal(result.values.safetyStock, undefined);
  assert.ok(
    validatePredictionInput({ ...validInput, discount: true }).errors.some(
      (error) => error.includes('Discount must be a finite number'),
    ),
  );
});

test('derives model calendar features from the explicitly selected date', () => {
  assert.deepEqual(forecastDateFeatures('2023-08-31'), {
    year: 2023,
    month: 8,
    dayOfWeek: 3,
  });
  assert.equal(forecastDateFeatures('2023-02-30'), null);
});

test('all catalog product defaults remain inside model training bounds', () => {
  assert.equal(PRODUCTS.find((product) => product.id === 'P0001').defaultPrice, 799);
  for (const product of PRODUCTS) {
    const result = validatePredictionInput({
      ...validInput,
      productId: product.id,
      category: product.category,
      price: product.predictionDefaultPrice,
      competitorPricing: product.predictionDefaultCompetitor,
    });
    assert.deepEqual(result.errors, [], `${product.id} default values should be valid`);
  }
});
