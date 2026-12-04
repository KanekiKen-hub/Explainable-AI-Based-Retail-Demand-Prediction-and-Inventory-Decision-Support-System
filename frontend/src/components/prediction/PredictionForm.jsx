import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CATEGORIES,
  PRODUCTS,
  REGIONS,
  SEASONS,
  WEATHER_CONDITIONS,
  DEFAULT_SAFETY_STOCK,
} from '../../utils/constants';
import api from '../../services/api';
import {
  forecastDateFeatures,
  getInitialProductId,
  TRAINING_DOMAIN,
  validatePredictionInput,
} from '../../utils/predictionValidation';

export default function PredictionForm({ onPredictionResult, onLoadingChange }) {
  const [searchParams] = useSearchParams();
  const requestedProductId = searchParams.get('productId');
  const initialProductId = getInitialProductId(requestedProductId);
  const [products, setProducts] = useState([]);
  const [stores, setStores] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(null);
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const [inventoryRecord, setInventoryRecord] = useState(null);
  const [inventoryError, setInventoryError] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState(() => ({
    storeId: '',
    productId: initialProductId,
    category: '',
    region: 'North',
    price: '',
    discount: 10,
    promotion: true,
    weatherCondition: 'Sunny',
    seasonality: 'Winter',
    festivalPeriod: true,
    inventoryLevel: '',
    competitorPricing: '',
    forecastDate: '',
    safetyStock: '',
  }));

  const [catalogTick, setCatalogTick] = useState(0);
  const [inventoryTick, setInventoryTick] = useState(0);

  const retryCatalog = useCallback(() => {
    setCatalogLoading(true);
    setCatalogError(null);
    setCatalogTick((t) => t + 1);
  }, []);

  const retryInventory = useCallback(() => {
    setInventoryLoading(true);
    setInventoryError(null);
    setInventoryTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchCatalog() {
      const [productRes, storeRes] = await Promise.all([
        api.getProducts({ active: 'true' }),
        api.getStores({ active: 'true' }),
      ]);
      if (cancelled) return;

      if (!productRes.success || !storeRes.success) {
        setCatalogError(
          productRes.error || storeRes.error || 'Could not load product and store catalog.',
        );
        setCatalogLoading(false);
        return;
      }

      const activeProducts = (productRes.data || []).filter((p) => p.active !== false);
      const activeStores = (storeRes.data || []).filter((s) => s.active !== false);
      setProducts(activeProducts);
      setStores(activeStores);

      const requestedMatch =
        requestedProductId !== null
          ? activeProducts.find((product) => product.id === requestedProductId)
          : null;
      const defaultProduct = requestedMatch || (requestedProductId === null ? activeProducts[0] : null);
      const defaultStore = activeStores[0] || null;

      setFormData((previous) => ({
        ...previous,
        storeId:
          activeStores.some((s) => s.id === previous.storeId)
            ? previous.storeId
            : (defaultStore?.id ?? ''),
        region:
          activeStores.find((s) => s.id === previous.storeId)?.region ??
          defaultStore?.region ??
          previous.region,
        productId: defaultProduct ? defaultProduct.id : '',
        category: defaultProduct ? defaultProduct.category : '',
        price: defaultProduct
          ? (defaultProduct.predictionDefaultPrice ??
            PRODUCTS.find((item) => item.id === defaultProduct.id)?.predictionDefaultPrice ??
            defaultProduct.defaultPrice ??
            '')
          : '',
        competitorPricing: defaultProduct
          ? (defaultProduct.predictionDefaultCompetitor ??
            PRODUCTS.find((item) => item.id === defaultProduct.id)?.predictionDefaultCompetitor ??
            defaultProduct.competitorPrice ??
            '')
          : '',
      }));
      setCatalogLoading(false);
    }
    fetchCatalog();
    return () => {
      cancelled = true;
    };
  }, [requestedProductId, catalogTick]);

  useEffect(() => {
    if (catalogLoading || !formData.productId || !formData.storeId) return;
    let cancelled = false;
    async function fetchPairInventory() {
      const result = await api.getInventoryByPair(formData.productId, formData.storeId);
      if (cancelled) return;
      if (!result.success) {
        setInventoryRecord(null);
        setInventoryError(result.error);
        setFormData((previous) => ({
          ...previous,
          inventoryLevel: '',
        }));
        setInventoryLoading(false);
        return;
      }
      setInventoryError(null);
      setInventoryRecord(result.data);
      setFormData((previous) => ({
        ...previous,
        inventoryLevel: result.data.currentStock,
      }));
      setInventoryLoading(false);
    }
    fetchPairInventory();
    return () => {
      cancelled = true;
    };
  }, [catalogLoading, formData.productId, formData.storeId, inventoryTick]);

  const selectedProduct = products.find((p) => p.id === formData.productId) || null;
  const selectedStore = stores.find((s) => s.id === formData.storeId) || null;
  const requestedProduct =
    requestedProductId !== null
      ? products.find((p) => p.id === requestedProductId) || null
      : null;
  const unsupportedRequestedProduct =
    !catalogLoading &&
    !catalogError &&
    requestedProductId !== null &&
    !requestedProduct &&
    !selectedProduct;

  const visibleErrorMessage = unsupportedRequestedProduct
    ? `Unsupported or inactive product ID "${requestedProductId}". Select a supported product to continue.`
    : errorMessage;

  const inputAssessment =
    formData.productId && formData.inventoryLevel !== ''
      ? validatePredictionInput(formData)
      : { errors: [], warnings: [], values: {} };

  const handleProductChange = (e) => {
    const pId = e.target.value;
    const prod = products.find((p) => p.id === pId);
    setErrorMessage(null);
    setInventoryLoading(true);
    setInventoryError(null);
    if (prod) {
      setFormData((prev) => ({
        ...prev,
        productId: pId,
        category: prod.category,
        price:
          prod.predictionDefaultPrice ??
          PRODUCTS.find((item) => item.id === prod.id)?.predictionDefaultPrice ??
          prod.defaultPrice ??
          '',
        competitorPricing:
          prod.predictionDefaultCompetitor ??
          PRODUCTS.find((item) => item.id === prod.id)?.predictionDefaultCompetitor ??
          prod.competitorPrice ??
          '',
      }));
    } else {
      setFormData((prev) => ({ ...prev, productId: pId }));
    }
  };

  const handleStoreChange = (e) => {
    const sId = e.target.value;
    const store = stores.find((s) => s.id === sId);
    setErrorMessage(null);
    setInventoryLoading(true);
    setInventoryError(null);
    if (store) {
      setFormData((prev) => ({
        ...prev,
        storeId: sId,
        region: store.region,
      }));
    } else {
      setFormData((prev) => ({ ...prev, storeId: sId }));
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setErrorMessage(null);
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedProduct) {
      setErrorMessage(
        `Unsupported or inactive product ID "${formData.productId}". Select a supported product to continue.`,
      );
      return;
    }
    if (!selectedStore) {
      setErrorMessage(`Unsupported or inactive store ID "${formData.storeId}".`);
      return;
    }
    if (inventoryError || !inventoryRecord) {
      setErrorMessage(
        inventoryError ||
          `Inventory is not configured for ${formData.productId} at ${formData.storeId}.`,
      );
      return;
    }
    if (!CATEGORIES.includes(formData.category)) {
      setErrorMessage(`Unsupported category "${formData.category}".`);
      return;
    }
    if (!REGIONS.includes(formData.region)) {
      setErrorMessage(`Unsupported region "${formData.region}".`);
      return;
    }
    if (!WEATHER_CONDITIONS.includes(formData.weatherCondition)) {
      setErrorMessage(`Unsupported weather condition "${formData.weatherCondition}".`);
      return;
    }
    if (!SEASONS.includes(formData.seasonality)) {
      setErrorMessage(`Unsupported seasonality "${formData.seasonality}".`);
      return;
    }

    const validation = validatePredictionInput(formData);
    if (validation.errors.length > 0) {
      setErrorMessage(validation.errors[0]);
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    onPredictionResult(null);
    if (onLoadingChange) onLoadingChange(true);

    try {
      const { forecastDate, safetyStock, ...rest } = formData;
      const payload = {
        ...rest,
        forecastDate,
        price: Number(formData.price),
        discount: Number(formData.discount),
        inventoryLevel: Number(inventoryRecord.currentStock),
        competitorPricing: Number(formData.competitorPricing),
        ...forecastDateFeatures(forecastDate),
      };
      if (
        safetyStock !== '' &&
        !(typeof safetyStock === 'string' && safetyStock.trim() === '')
      ) {
        payload.safetyStock = Number(safetyStock);
      }

      const result = await api.predictDemand(payload);
      if (result.success) {
        onPredictionResult(result.data);
      } else {
        setErrorMessage(result.error);
      }
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
      if (onLoadingChange) onLoadingChange(false);
    }
  };

  const configuredSafetyHint =
    inventoryRecord?.safetyStock !== null && inventoryRecord?.safetyStock !== undefined
      ? `Optional user assumption; blank uses configured DB safety stock (${inventoryRecord.safetyStock} units)`
      : `Optional user assumption; blank uses configured ${DEFAULT_SAFETY_STOCK}`;

  return (
    <div className="form-card">
      <div style={{ marginBottom: '20px' }}>
        <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
          Prediction Input Parameters
        </h3>
        <p style={{ fontSize: '13px', color: '#64748b' }}>
          Configure retail variables to forecast demand & determine optimal order quantity
        </p>
      </div>

      {catalogLoading && (
        <div
          style={{
            backgroundColor: '#eff6ff',
            border: '1px solid #bfdbfe',
            color: '#1d4ed8',
            padding: '12px 16px',
            borderRadius: '8px',
            fontSize: '13px',
            marginBottom: '16px',
          }}
        >
          Loading active stores and products from database...
        </div>
      )}

      {catalogError && (
        <div
          style={{
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            padding: '12px 16px',
            borderRadius: '8px',
            fontSize: '13px',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <span>⚠️ {catalogError}</span>
          <button
            type="button"
            onClick={retryCatalog}
            style={{
              padding: '6px 12px',
              borderRadius: '6px',
              border: '1px solid #fca5a5',
              background: '#ffffff',
              color: '#b91c1c',
              fontWeight: 600,
              fontSize: '12px',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            Retry
          </button>
        </div>
      )}

      {!catalogLoading && !catalogError && (products.length === 0 || stores.length === 0) && (
        <div
          style={{
            backgroundColor: '#fffbeb',
            border: '1px solid #fde68a',
            color: '#92400e',
            padding: '12px 16px',
            borderRadius: '8px',
            fontSize: '13px',
            marginBottom: '16px',
          }}
        >
          No active products or stores found in the database.
        </div>
      )}

      {visibleErrorMessage && (
        <div
          style={{
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            padding: '12px 16px',
            borderRadius: '8px',
            fontSize: '13px',
            marginBottom: '16px',
          }}
        >
          ⚠️ {visibleErrorMessage}
        </div>
      )}

      {inventoryError && !catalogLoading && formData.productId && formData.storeId && (
        <div
          style={{
            backgroundColor: '#fffbeb',
            border: '1px solid #fde68a',
            color: '#92400e',
            padding: '12px 16px',
            borderRadius: '8px',
            fontSize: '13px',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <span>
            {inventoryError}{' '}
            <Link
              to={`/inventory?productId=${encodeURIComponent(formData.productId)}&storeId=${encodeURIComponent(formData.storeId)}`}
              style={{ color: '#1d4ed8', fontWeight: 700 }}
            >
              Configure inventory →
            </Link>
          </span>
          <button
            type="button"
            onClick={retryInventory}
            style={{
              padding: '5px 10px',
              borderRadius: '6px',
              border: '1px solid #fcd34d',
              background: '#ffffff',
              color: '#92400e',
              fontWeight: 600,
              fontSize: '12px',
              cursor: 'pointer',
            }}
          >
            Retry
          </button>
        </div>
      )}

      {inputAssessment.warnings.length > 0 && (
        <div
          style={{
            backgroundColor: '#fffbeb',
            border: '1px solid #fde68a',
            color: '#92400e',
            padding: '12px 16px',
            borderRadius: '8px',
            fontSize: '13px',
            marginBottom: '16px',
          }}
        >
          {inputAssessment.warnings.join(' ')}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          {/* Store Selector */}
          <div className="form-group">
            <label className="form-label">
              Store Location
              <span className="form-hint">Region auto-syncs</span>
            </label>
            <select
              name="storeId"
              value={formData.storeId}
              onChange={handleStoreChange}
              disabled={catalogLoading || stores.length === 0}
              className="form-select"
            >
              {stores.length === 0 && (
                <option value="" disabled>
                  No stores available
                </option>
              )}
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id} - {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Product Selector */}
          <div className="form-group">
            <label className="form-label">
              Product Item
              <span className="form-hint">Price defaults load</span>
            </label>
            <select
              name="productId"
              value={formData.productId}
              onChange={handleProductChange}
              disabled={catalogLoading || products.length === 0}
              className="form-select"
            >
              {!formData.productId && (
                <option value="" disabled>
                  Select a supported product
                </option>
              )}
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} - {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Category */}
          <div className="form-group">
            <label className="form-label">Category</label>
            <select
              name="category"
              value={formData.category}
              onChange={handleChange}
              className="form-select"
            >
              {!formData.category && (
                <option value="" disabled>
                  Select category
                </option>
              )}
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Region */}
          <div className="form-group">
            <label className="form-label">Region</label>
            <select
              name="region"
              value={formData.region}
              onChange={handleChange}
              className="form-select"
            >
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r} Region
                </option>
              ))}
            </select>
          </div>

          {/* Price */}
          <div className="form-group">
            <label className="form-label">
              Unit Price ($)
              <span className="form-hint">
                Defaults to product training median. Allowed range:{' '}
                {TRAINING_DOMAIN.numericBounds.price.min}-
                {TRAINING_DOMAIN.numericBounds.price.max}
              </span>
            </label>
            <input
              type="number"
              name="price"
              value={formData.price}
              onChange={handleChange}
              step="0.01"
              min={TRAINING_DOMAIN.numericBounds.price.min}
              max={TRAINING_DOMAIN.numericBounds.price.max}
              required
              className="form-input"
            />
          </div>

          {/* Competitor Price */}
          <div className="form-group">
            <label className="form-label">
              Competitor Price ($)
              <span className="form-hint">
                Defaults to product training median. Allowed range:{' '}
                {TRAINING_DOMAIN.numericBounds.competitorPricing.min}-
                {TRAINING_DOMAIN.numericBounds.competitorPricing.max}
              </span>
            </label>
            <input
              type="number"
              name="competitorPricing"
              value={formData.competitorPricing}
              onChange={handleChange}
              step="0.01"
              min={TRAINING_DOMAIN.numericBounds.competitorPricing.min}
              max={TRAINING_DOMAIN.numericBounds.competitorPricing.max}
              required
              className="form-input"
            />
          </div>

          {/* Discount */}
          <div className="form-group">
            <label className="form-label">
              Discount (%)
              <span className="form-hint">
                Training range: {TRAINING_DOMAIN.numericBounds.discount.min}-
                {TRAINING_DOMAIN.numericBounds.discount.max}%
              </span>
              <span style={{ color: '#2563eb', fontWeight: 700 }}>{formData.discount}%</span>
            </label>
            <input
              type="range"
              name="discount"
              min={TRAINING_DOMAIN.numericBounds.discount.min}
              max={TRAINING_DOMAIN.numericBounds.discount.max}
              value={formData.discount}
              onChange={handleChange}
              style={{ width: '100%', accentColor: '#2563eb' }}
            />
          </div>

          {/* Current Inventory Level (Authoritative DB value) */}
          <div className="form-group">
            <label className="form-label">
              Current On-Hand Stock (Units)
              <span className="form-hint">
                {inventoryLoading
                  ? 'Loading persisted inventory...'
                  : 'Authoritative database stock (edit on Inventory page)'}
              </span>
            </label>
            <input
              type="number"
              name="inventoryLevel"
              value={formData.inventoryLevel}
              readOnly
              min={TRAINING_DOMAIN.numericBounds.inventoryLevel.min}
              max={TRAINING_DOMAIN.numericBounds.inventoryLevel.max}
              step="1"
              placeholder={inventoryLoading ? 'Loading...' : 'Not configured in DB'}
              required
              className="form-input"
              style={{ backgroundColor: '#f8fafc', cursor: 'not-allowed' }}
            />
          </div>

          {/* Forecast Date */}
          <div className="form-group">
            <label className="form-label">
              Forecast Date
              <span className="form-hint">
                Training dates: {TRAINING_DOMAIN.dateRange.min} to {TRAINING_DOMAIN.dateRange.max}
              </span>
            </label>
            <input
              type="date"
              name="forecastDate"
              value={formData.forecastDate}
              onChange={handleChange}
              min={TRAINING_DOMAIN.dateRange.min}
              max={TRAINING_DOMAIN.dateRange.max}
              required
              className="form-input"
            />
          </div>

          {/* Seasonality */}
          <div className="form-group">
            <label className="form-label">Seasonality</label>
            <select
              name="seasonality"
              value={formData.seasonality}
              onChange={handleChange}
              className="form-select"
            >
              {SEASONS.map((s) => (
                <option key={s} value={s}>
                  {s} Season
                </option>
              ))}
            </select>
          </div>

          {/* Weather */}
          <div className="form-group">
            <label className="form-label">Weather Condition</label>
            <select
              name="weatherCondition"
              value={formData.weatherCondition}
              onChange={handleChange}
              className="form-select"
            >
              {WEATHER_CONDITIONS.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>

          {/* Safety Stock */}
          <div className="form-group">
            <label className="form-label">
              Safety Stock Target
              <span className="form-hint">{configuredSafetyHint}</span>
            </label>
            <input
              type="number"
              name="safetyStock"
              value={formData.safetyStock}
              onChange={handleChange}
              min="0"
              step="any"
              placeholder="Blank = DB/default (20 u)"
              className="form-input"
            />
          </div>

          {/* Toggles */}
          <div className="form-group">
            <label className="form-label">Promotion Campaign</label>
            <div className="toggle-container">
              <span style={{ fontSize: '13px', fontWeight: 500 }}>
                {formData.promotion ? 'Active Campaign' : 'Standard Pricing'}
              </span>
              <label className="switch">
                <input
                  type="checkbox"
                  name="promotion"
                  checked={formData.promotion}
                  onChange={handleChange}
                />
                <span className="slider" />
              </label>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Festival / Holiday Period</label>
            <div className="toggle-container">
              <span style={{ fontSize: '13px', fontWeight: 500 }}>
                {formData.festivalPeriod ? 'Festival Peak' : 'Regular Period'}
              </span>
              <label className="switch">
                <input
                  type="checkbox"
                  name="festivalPeriod"
                  checked={formData.festivalPeriod}
                  onChange={handleChange}
                />
                <span className="slider" />
              </label>
            </div>
          </div>
        </div>

        <button
          type="submit"
          className="btn-primary"
          disabled={
            loading ||
            catalogLoading ||
            Boolean(catalogError) ||
            inventoryLoading ||
            Boolean(inventoryError) ||
            !inventoryRecord ||
            !selectedProduct ||
            !selectedStore
          }
        >
          {loading ? (
            <span>Computing Forecast & Inventory Decision...</span>
          ) : (
            <>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
              <span>Run AI Demand Prediction</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
