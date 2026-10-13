import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const api = {
  // Check backend health
  async checkHealth() {
    try {
      const response = await apiClient.get('/health');
      return { success: true, data: response.data };
    } catch (error) {
      console.error('API health check error:', error);
      return { success: false, error: error.message };
    }
  },

  // Fetch dashboard stats & aggregated data
  async getStats() {
    try {
      const response = await apiClient.get('/stats');
      return { success: true, data: response.data };
    } catch (error) {
      console.error('API get stats error:', error);
      return { success: false, error: error.message };
    }
  },

  // Fetch product analytics
  async getProducts() {
    try {
      const response = await apiClient.get('/products');
      return { success: true, data: response.data };
    } catch (error) {
      console.error('API get products error:', error);
      return { success: false, error: error.message };
    }
  },

  // Fetch single product by ID
  async getProductById(id) {
    try {
      const response = await apiClient.get(`/products/${id}`);
      return { success: true, data: response.data };
    } catch (error) {
      console.error('API get product error:', error);
      return { success: false, error: error.message };
    }
  },

  // Fetch store analytics
  async getStores() {
    try {
      const response = await apiClient.get('/stores');
      return { success: true, data: response.data };
    } catch (error) {
      console.error('API get stores error:', error);
      return { success: false, error: error.message };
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
        error: error.response?.data?.message || error.message || 'Prediction failed',
      };
    }
  },
};

export default api;
