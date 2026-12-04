import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import Dashboard from './pages/Dashboard/Dashboard';
import DemandForecast from './pages/DemandForecast/DemandForecast';
import Inventory from './pages/Inventory/Inventory';
import Products from './pages/Products/Products';
import ProductDetail from './pages/ProductDetail/ProductDetail';
import Stores from './pages/Stores/Stores';
import StoreDetail from './pages/StoreDetail/StoreDetail';
import Analytics from './pages/Analytics/Analytics';
import Explainability from './pages/Explainability/Explainability';
import Suppliers from './pages/Suppliers/Suppliers';
import SupplierDetail from './pages/SupplierDetail/SupplierDetail';
import PurchaseOrders from './pages/PurchaseOrders/PurchaseOrders';
import CreatePurchaseOrder from './pages/PurchaseOrders/CreatePurchaseOrder';
import PurchaseOrderDetail from './pages/PurchaseOrders/PurchaseOrderDetail';

export default function App() {
  return (
    <BrowserRouter>
      <div className="app-container">
        <Sidebar />
        <div className="main-wrapper">
          <Header />
          <main style={{ flex: 1 }}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/forecast" element={<DemandForecast />} />
              <Route path="/explainability" element={<Explainability />} />
              <Route path="/inventory" element={<Inventory />} />
              <Route path="/suppliers" element={<Suppliers />} />
              <Route path="/suppliers/:id" element={<SupplierDetail />} />
              <Route path="/purchase-orders" element={<PurchaseOrders />} />
              <Route path="/purchase-orders/new" element={<CreatePurchaseOrder />} />
              <Route path="/purchase-orders/:id" element={<PurchaseOrderDetail />} />
              <Route path="/products" element={<Products />} />
              <Route path="/products/:id" element={<ProductDetail />} />
              <Route path="/stores" element={<Stores />} />
              <Route path="/stores/:id" element={<StoreDetail />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </div>
    </BrowserRouter>
  );
}
