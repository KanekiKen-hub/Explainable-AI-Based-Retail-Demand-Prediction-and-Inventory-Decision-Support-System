import axios from 'axios';

const API_BASE_URL = import.meta.env?.VITE_API_URL || '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const extractErrorMessage = (error, fallback) => {
  const msg = error?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join('; ');
  if (typeof msg === 'string' && msg.trim()) return msg;
  return error?.message || fallback;
};

export const api = {
  // Check backend health
  async checkHealth() {
    try {
      const response = await apiClient.get('/health');
      return { success: true, data: response.data };
    } catch (error) {
      console.error('API health check error:', error);
      return { success: false, error: extractErrorMessage(error, 'Health check failed') };
    }
  },

  // Fetch dashboard stats & aggregated data
  async getStats(params = {}) {
    try {
      const response = await apiClient.get('/stats', { params });
      return { success: true, data: response.data };
    } catch (error) {
      console.error('API get stats error:', error);
      return { success: false, error: extractErrorMessage(error, 'Stats unavailable') };
    }
  },

  // Live Business Analytics & Global Explainability
  async getDemandAnalytics(params = {}) {
    try {
      const response = await apiClient.get('/analytics/demand', { params });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Demand analytics unavailable'),
      };
    }
  },

  async getInventoryAnalytics(params = {}) {
    try {
      const response = await apiClient.get('/analytics/inventory', { params });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Inventory analytics unavailable'),
      };
    }
  },

  async getProcurementAnalytics(params = {}) {
    try {
      const response = await apiClient.get('/analytics/procurement', { params });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Procurement analytics unavailable'),
      };
    }
  },

  async getGlobalExplainability() {
    try {
      const response = await apiClient.get('/analytics/explainability/global');
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Global explainability unavailable'),
      };
    }
  },

  async getForecastPerformance() {
    try {
      const response = await apiClient.get('/analytics/forecast-performance');
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Forecast performance unavailable'),
      };
    }
  },

  // Fetch products catalog
  async getProducts(params = {}) {
    try {
      const response = await apiClient.get('/products', { params });
      return { success: true, data: response.data };
    } catch (error) {
      console.error('API get products error:', error);
      return { success: false, error: extractErrorMessage(error, 'Products unavailable') };
    }
  },

  // Fetch single product by ID
  async getProductById(id) {
    try {
      const response = await apiClient.get(`/products/${id}`);
      return { success: true, data: response.data };
    } catch (error) {
      console.error('API get product error:', error);
      return { success: false, error: extractErrorMessage(error, 'Product unavailable') };
    }
  },

  // Fetch stores catalog
  async getStores(params = {}) {
    try {
      const response = await apiClient.get('/stores', { params });
      return { success: true, data: response.data };
    } catch (error) {
      console.error('API get stores error:', error);
      return { success: false, error: extractErrorMessage(error, 'Stores unavailable') };
    }
  },

  // Fetch single store by ID
  async getStoreById(id) {
    try {
      const response = await apiClient.get(`/stores/${id}`);
      return { success: true, data: response.data };
    } catch (error) {
      console.error('API get store error:', error);
      return { success: false, error: extractErrorMessage(error, 'Store unavailable') };
    }
  },

  async getInventory(params = {}) {
    try {
      const response = await apiClient.get('/inventory', { params });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Inventory unavailable'),
      };
    }
  },

  async getInventoryIntelligence(params = {}) {
    try {
      const response = await apiClient.get('/inventory/intelligence', { params });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Inventory intelligence unavailable'),
      };
    }
  },

  async getInventoryByProduct(productId) {
    try {
      const response = await apiClient.get(`/inventory/product/${productId}`);
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Inventory unavailable'),
      };
    }
  },

  async getInventoryByStore(storeId) {
    try {
      const response = await apiClient.get(`/inventory/store/${storeId}`);
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Inventory unavailable'),
      };
    }
  },

  async getInventoryByPair(productId, storeId) {
    try {
      const response = await apiClient.get(`/inventory/${productId}/${storeId}`);
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Inventory unavailable'),
      };
    }
  },

  async updateInventory(productId, storeId, payload) {
    try {
      const response = await apiClient.put(
        `/inventory/${productId}/${storeId}`,
        payload,
      );
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Inventory update failed'),
      };
    }
  },

  async getPredictionHistory(params = {}) {
    try {
      const response = await apiClient.get('/predictions/history', { params });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'History unavailable'),
      };
    }
  },

  async getPredictionById(id) {
    try {
      const response = await apiClient.get(`/predictions/history/${id}`);
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        status: error?.response?.status ?? null,
        error: extractErrorMessage(error, 'Prediction unavailable'),
      };
    }
  },

  async getPredictionExplanation(id) {
    try {
      const response = await apiClient.get(`/predictions/history/${id}/explanation`);
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        status: error?.response?.status ?? null,
        error: extractErrorMessage(error, 'Prediction explanation unavailable'),
      };
    }
  },

  // Suppliers & Product-Supplier management
  async getSuppliers(params = {}) {
    try {
      const response = await apiClient.get('/suppliers', { params });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Suppliers unavailable'),
      };
    }
  },

  async getSupplierById(id) {
    try {
      const response = await apiClient.get(`/suppliers/${id}`);
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Supplier unavailable'),
      };
    }
  },

  async getSuppliersByProduct(productId, params = {}) {
    try {
      const response = await apiClient.get(`/suppliers/by-product/${productId}`, { params });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Product suppliers unavailable'),
      };
    }
  },

  async createSupplier(payload) {
    try {
      const response = await apiClient.post('/suppliers', payload);
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Failed to create supplier'),
      };
    }
  },

  async updateSupplier(id, payload) {
    try {
      const response = await apiClient.put(`/suppliers/${id}`, payload);
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Failed to update supplier'),
      };
    }
  },

  async setSupplierActive(id, active) {
    try {
      const response = await apiClient.patch(`/suppliers/${id}/active`, { active });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Failed to update supplier status'),
      };
    }
  },

  async upsertProductSupplier(supplierId, productId, payload) {
    try {
      const response = await apiClient.put(
        `/suppliers/${supplierId}/products/${productId}`,
        payload,
      );
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Failed to link product to supplier'),
      };
    }
  },

  async removeProductSupplier(supplierId, productId) {
    try {
      const response = await apiClient.delete(
        `/suppliers/${supplierId}/products/${productId}`,
      );
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Failed to unlink product from supplier'),
      };
    }
  },

  // Purchase Orders & Goods Receipts
  async getPurchaseOrders(params = {}) {
    try {
      const response = await apiClient.get('/purchase-orders', { params });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Purchase orders unavailable'),
      };
    }
  },

  async getPurchaseOrderById(id) {
    try {
      const response = await apiClient.get(`/purchase-orders/${id}`);
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Purchase order unavailable'),
      };
    }
  },

  async createPurchaseOrder(payload) {
    try {
      const response = await apiClient.post('/purchase-orders', payload);
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Failed to create purchase order'),
      };
    }
  },

  async approvePurchaseOrder(id) {
    try {
      const response = await apiClient.post(`/purchase-orders/${id}/approve`);
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Failed to approve purchase order'),
      };
    }
  },

  async markPurchaseOrderOrdered(id) {
    try {
      const response = await apiClient.post(`/purchase-orders/${id}/order`);
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Failed to mark purchase order as ordered'),
      };
    }
  },

  async cancelPurchaseOrder(id) {
    try {
      const response = await apiClient.post(`/purchase-orders/${id}/cancel`);
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Failed to cancel purchase order'),
      };
    }
  },

  async receiveGoods(purchaseOrderId, payload) {
    try {
      const response = await apiClient.post(
        `/purchase-orders/${purchaseOrderId}/receipts`,
        payload,
      );
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Goods receipt failed'),
      };
    }
  },

  async getGoodsReceipts(params = {}) {
    try {
      const response = await apiClient.get('/goods-receipts', { params });
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: extractErrorMessage(error, 'Goods receipts unavailable'),
      };
    }
  },

  // Submit prediction parameters
  async predictDemand(predictionPayload) {
    try {
      const response = await apiClient.post('/predictions', predictionPayload, {
        timeout: 65000,
      });
      return { success: true, data: response.data };
    } catch (error) {
      console.error('API prediction error:', error);
      return {
        success: false,
        error: extractErrorMessage(error, 'Prediction failed'),
      };
    }
  },
};

export default api;
