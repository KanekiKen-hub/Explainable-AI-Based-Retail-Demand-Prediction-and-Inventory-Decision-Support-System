import React, { useState } from 'react';
import {
  CATEGORIES,
  REGIONS,
  SEASONS,
  WEATHER_CONDITIONS,
  STORES,
  PRODUCTS,
  DEFAULT_SAFETY_STOCK,
} from '../../utils/constants';
import api from '../../services/api';
import { savePersistedInventoryEntry } from '../../utils/inventoryStorage';

export default function PredictionForm({ onPredictionResult, onLoadingChange }) {
  const [formData, setFormData] = useState({
    storeId: 'S001',
    productId: 'P0001',
    category: 'Electronics',
    region: 'North',
    price: 799,
    discount: 10,
    promotion: true,
    weatherCondition: 'Sunny',
    seasonality: 'Winter',
    festivalPeriod: true,
    inventoryLevel: 50,
    competitorPricing: 820,
    safetyStock: DEFAULT_SAFETY_STOCK,
  });

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  // Handle Product change to automatically set category and default prices
  const handleProductChange = (e) => {
    const pId = e.target.value;
    const selectedProd = PRODUCTS.find((p) => p.id === pId);
    if (selectedProd) {
      setFormData((prev) => ({
        ...prev,
        productId: pId,
        category: selectedProd.category,
        price: selectedProd.defaultPrice,
        competitorPricing: selectedProd.defaultCompetitor,
      }));
    } else {
      setFormData((prev) => ({ ...prev, productId: pId }));
    }
  };

  // Handle Store change to auto-set region
  const handleStoreChange = (e) => {
    const sId = e.target.value;
    const selectedStore = STORES.find((s) => s.id === sId);
    if (selectedStore) {
      setFormData((prev) => ({
        ...prev,
        storeId: sId,
        region: selectedStore.region,
      }));
    } else {
      setFormData((prev) => ({ ...prev, storeId: sId }));
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);
    if (onLoadingChange) onLoadingChange(true);

    try {
      const payload = {
        ...formData,
        price: Number(formData.price),
        discount: Number(formData.discount),
        inventoryLevel: Number(formData.inventoryLevel),
        competitorPricing: Number(formData.competitorPricing),
        safetyStock: Number(formData.safetyStock),
      };

      const result = await api.predictDemand(payload);
      if (result.success) {
        const selectedStore = STORES.find((store) => store.id === formData.storeId);
        const selectedProduct = PRODUCTS.find((product) => product.id === formData.productId);

        savePersistedInventoryEntry({
          id: `PRED-${formData.storeId}-${formData.productId}-${Date.now()}`,
          product: selectedProduct?.name || formData.productId,
          store: selectedStore?.name || formData.storeId,
          currentStock: Number(formData.inventoryLevel),
          predictedDemand: Number(result.data.predictedDemand),
          safetyStock: Number(result.data.safetyStock ?? DEFAULT_SAFETY_STOCK),
          recommendedOrder: Number(result.data.recommendedOrderQuantity ?? result.data.recommendedOrder ?? 0),
          status: result.data.inventoryStatus,
        });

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

      {errorMessage && (
        <div style={{
          backgroundColor: '#fef2f2',
          border: '1px solid #fecaca',
          color: '#b91c1c',
          padding: '12px 16px',
          borderRadius: '8px',
          fontSize: '13px',
          marginBottom: '16px'
        }}>
          ⚠️ {errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit}>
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
              className="form-select"
            >
              {STORES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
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
              className="form-select"
            >
              {PRODUCTS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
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
            <label className="form-label">Unit Price ($)</label>
            <input
              type="number"
              name="price"
              value={formData.price}
              onChange={handleChange}
              step="0.1"
              min="1"
              required
              className="form-input"
            />
          </div>

          {/* Competitor Price */}
          <div className="form-group">
            <label className="form-label">Competitor Price ($)</label>
            <input
              type="number"
              name="competitorPricing"
              value={formData.competitorPricing}
              onChange={handleChange}
              step="0.1"
              min="1"
              required
              className="form-input"
            />
          </div>

          {/* Discount */}
          <div className="form-group">
            <label className="form-label">
              Discount (%)
              <span style={{ color: '#2563eb', fontWeight: 700 }}>{formData.discount}%</span>
            </label>
            <input
              type="range"
              name="discount"
              min="0"
              max="50"
              value={formData.discount}
              onChange={handleChange}
              style={{ width: '100%', accentColor: '#2563eb' }}
            />
          </div>

          {/* Current Inventory Level */}
          <div className="form-group">
            <label className="form-label">Current On-Hand Stock (Units)</label>
            <input
              type="number"
              name="inventoryLevel"
              value={formData.inventoryLevel}
              onChange={handleChange}
              min="0"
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
              <span className="form-hint">Buffer for uncertainty</span>
            </label>
            <input
              type="number"
              name="safetyStock"
              value={formData.safetyStock}
              onChange={handleChange}
              min="0"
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

          <div className="form-group full-width">
            <label className="form-label">Festival / Holiday Period</label>
            <div className="toggle-container">
              <span style={{ fontSize: '13px', fontWeight: 500 }}>
                {formData.festivalPeriod ? 'During Holiday / Festival Peak' : 'Regular Operational Period'}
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

        <button type="submit" className="btn-primary" disabled={loading}>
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
