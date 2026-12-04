import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';

export default function SupplierDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [supplier, setSupplier] = useState(null);
  const [allProducts, setAllProducts] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [editName, setEditName] = useState('');
  const [editContact, setEditContact] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editLeadTime, setEditLeadTime] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState(null);
  const [profileErr, setProfileErr] = useState(null);

  const [linkProductId, setLinkProductId] = useState('');
  const [linkSku, setLinkSku] = useState('');
  const [linkUnitPrice, setLinkUnitPrice] = useState('');
  const [linkLeadTime, setLinkLeadTime] = useState('');
  const [savingLink, setSavingLink] = useState(false);
  const [linkMsg, setLinkMsg] = useState(null);
  const [linkErr, setLinkErr] = useState(null);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchDetail() {
      const supRes = await api.getSupplierById(id);
      if (cancelled) return;
      if (!supRes.success || !supRes.data) {
        setError(supRes.error || 'Supplier not found.');
        setLoading(false);
        return;
      }
      const s = supRes.data;
      setSupplier(s);
      setEditName(s.name || '');
      setEditContact(s.contactPerson || '');
      setEditEmail(s.email || '');
      setEditPhone(s.phone || '');
      setEditAddress(s.address || '');
      setEditLeadTime(
        s.leadTimeDays !== null && s.leadTimeDays !== undefined
          ? String(s.leadTimeDays)
          : '',
      );

      const [prodRes, poRes] = await Promise.all([
        api.getProducts(),
        api.getPurchaseOrders({ supplierId: id, limit: 20 }),
      ]);
      if (cancelled) return;

      const prodList = prodRes.success && Array.isArray(prodRes.data) ? prodRes.data : [];
      setAllProducts(prodList);
      setLinkProductId((prev) => prev || prodList[0]?.id || '');
      setPurchaseOrders(poRes.success ? poRes.data?.items || [] : []);
      setLoading(false);
    }
    fetchDetail();
    return () => {
      cancelled = true;
    };
  }, [id, reloadTick]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileErr(null);
    setProfileMsg(null);
    if (!editName.trim()) {
      setProfileErr('Supplier name is required.');
      return;
    }

    const payload = {
      name: editName.trim(),
      contactPerson: editContact.trim() || null,
      email: editEmail.trim() || null,
      phone: editPhone.trim() || null,
      address: editAddress.trim() || null,
    };
    if (editLeadTime.trim() === '') {
      payload.leadTimeDays = null;
    } else {
      const parsed = Number(editLeadTime);
      if (!Number.isInteger(parsed) || parsed < 0) {
        setProfileErr('Lead time must be a non-negative whole number.');
        return;
      }
      payload.leadTimeDays = parsed;
    }

    setSavingProfile(true);
    const res = await api.updateSupplier(id, payload);
    setSavingProfile(false);
    if (!res.success) {
      setProfileErr(res.error || 'Failed to update supplier.');
      return;
    }
    setProfileMsg('Supplier details updated.');
    triggerReload();
  };

  const handleToggleActive = async () => {
    const res = await api.setSupplierActive(id, !supplier.active);
    if (!res.success) {
      setProfileErr(res.error || 'Failed to update status.');
      return;
    }
    triggerReload();
  };

  const handleLinkProduct = async (e) => {
    e.preventDefault();
    setLinkErr(null);
    setLinkMsg(null);
    if (!linkProductId) {
      setLinkErr('Select a product to link.');
      return;
    }

    const payload = {
      active: true,
      ...(linkSku.trim() ? { supplierSku: linkSku.trim() } : {}),
    };
    if (linkUnitPrice.trim() !== '') {
      const price = Number(linkUnitPrice);
      if (!Number.isFinite(price) || price < 0) {
        setLinkErr('Unit purchase price must be non-negative.');
        return;
      }
      payload.unitPrice = price;
    }
    if (linkLeadTime.trim() !== '') {
      const days = Number(linkLeadTime);
      if (!Number.isInteger(days) || days < 0) {
        setLinkErr('Lead time override must be a non-negative whole number.');
        return;
      }
      payload.leadTimeDays = days;
    }

    setSavingLink(true);
    const res = await api.upsertProductSupplier(id, linkProductId, payload);
    setSavingLink(false);

    if (!res.success) {
      setLinkErr(res.error || 'Failed to link product.');
      return;
    }

    setLinkMsg(`Product ${linkProductId} linked to ${supplier.name}.`);
    setLinkSku('');
    setLinkUnitPrice('');
    setLinkLeadTime('');
    triggerReload();
  };

  const handleUnlinkProduct = async (productId) => {
    const res = await api.removeProductSupplier(id, productId);
    if (!res.success) {
      setLinkErr(res.error || 'Failed to unlink product.');
      return;
    }
    triggerReload();
  };

  if (loading) return <LoadingSpinner message={`Loading supplier ${id}...`} />;

  if (error || !supplier) {
    return (
      <div className="page-container">
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', padding: '24px', marginTop: '24px' }}>
          <div style={{ fontWeight: 700, color: '#b91c1c' }}>Supplier Unavailable</div>
          <div style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>{error || 'Supplier not found.'}</div>
          <div style={{ display: 'flex', gap: '12px', marginTop: '14px', alignItems: 'center' }}>
            <button type="button" onClick={triggerReload} style={{ padding: '6px 14px', borderRadius: '6px', border: '1px solid #fca5a5', background: '#fff', color: '#b91c1c', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}>
              Retry
            </button>
            <Link to="/suppliers" style={{ color: '#2563eb', fontWeight: 600, fontSize: '13px' }}>
              Back to Suppliers
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const linkedProducts = supplier.products || [];

  return (
    <div className="page-container">
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', fontSize: '13px', color: '#94a3b8' }}>
        <Link to="/suppliers" style={{ color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}>Suppliers</Link>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 18 6-6-6-6" /></svg>
        <span style={{ color: '#475569', fontWeight: 500 }}>{supplier.name}</span>
      </div>

      {/* Hero Header */}
      <div style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', borderRadius: '14px', padding: '28px 32px', marginBottom: '24px', border: '1px solid #334155', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', gap: '10px', marginBottom: '8px', alignItems: 'center' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '20px', background: '#ffffff18', color: supplier.active ? '#34d399' : '#94a3b8' }}>
              {supplier.active ? 'Active' : 'Inactive'}
            </span>
            <span style={{ fontSize: '11px', fontWeight: 600, padding: '3px 10px', borderRadius: '20px', background: '#2563eb25', color: '#93c5fd' }}>
              Default Lead Time: {supplier.leadTimeDays !== null && supplier.leadTimeDays !== undefined ? `${supplier.leadTimeDays} days` : 'Unknown'}
            </span>
          </div>
          <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#f8fafc', margin: 0 }}>{supplier.name}</h2>
          <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px', fontFamily: 'var(--font-mono)' }}>
            {supplier.id}
            {supplier.contactPerson ? ` · ${supplier.contactPerson}` : ''}
            {supplier.email ? ` · ${supplier.email}` : ''}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            type="button"
            onClick={handleToggleActive}
            style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #475569', background: 'rgba(255,255,255,0.08)', color: '#f8fafc', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer' }}
          >
            {supplier.active ? 'Deactivate' : 'Activate'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/suppliers')}
            style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #334155', background: 'rgba(255,255,255,0.06)', color: '#94a3b8', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer' }}
          >
            Back
          </button>
        </div>
      </div>

      {/* Edit Supplier Profile */}
      <div className="chart-card" style={{ marginBottom: '24px' }}>
        <div className="chart-header">
          <div>
            <div className="chart-title">Supplier Profile</div>
            <div className="chart-subtitle">Update contact information and known delivery lead time</div>
          </div>
        </div>
        {profileErr && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '10px 14px', borderRadius: '8px', fontSize: '13px', marginBottom: '12px' }}>⚠️ {profileErr}</div>}
        {profileMsg && <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', padding: '10px 14px', borderRadius: '8px', fontSize: '13px', marginBottom: '12px' }}>✓ {profileMsg}</div>}
        <form onSubmit={handleSaveProfile} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', alignItems: 'end' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Name *</label>
            <input type="text" required value={editName} onChange={(e) => setEditName(e.target.value)} className="form-input" />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Contact Person</label>
            <input type="text" value={editContact} onChange={(e) => setEditContact(e.target.value)} className="form-input" />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Email</label>
            <input type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} className="form-input" />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Phone</label>
            <input type="text" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} className="form-input" />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Address</label>
            <input type="text" value={editAddress} onChange={(e) => setEditAddress(e.target.value)} className="form-input" />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Lead Time (Days)</label>
            <input type="number" min="0" step="1" value={editLeadTime} onChange={(e) => setEditLeadTime(e.target.value)} placeholder="If known" className="form-input" />
          </div>
          <button type="submit" disabled={savingProfile} className="btn-primary" style={{ width: '100%', padding: '10px 16px' }}>
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </div>

      {/* Assign Product-Supplier Link */}
      <div className="chart-card" style={{ marginBottom: '24px' }}>
        <div className="chart-header">
          <div>
            <div className="chart-title">Products Supplied ({linkedProducts.length})</div>
            <div className="chart-subtitle">Assign catalog products to this supplier with optional purchase price & SKU lead-time override</div>
          </div>
        </div>
        {linkErr && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '10px 14px', borderRadius: '8px', fontSize: '13px', marginBottom: '12px' }}>⚠️ {linkErr}</div>}
        {linkMsg && <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', padding: '10px 14px', borderRadius: '8px', fontSize: '13px', marginBottom: '12px' }}>✓ {linkMsg}</div>}
        <form onSubmit={handleLinkProduct} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', alignItems: 'end', marginBottom: '20px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Product</label>
            <select value={linkProductId} onChange={(e) => setLinkProductId(e.target.value)} className="form-select">
              {allProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} - {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Supplier SKU (Optional)</label>
            <input type="text" value={linkSku} onChange={(e) => setLinkSku(e.target.value)} placeholder="Vendor SKU" className="form-input" />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Unit Purchase Price ($)</label>
            <input type="number" min="0" step="0.01" value={linkUnitPrice} onChange={(e) => setLinkUnitPrice(e.target.value)} placeholder="If known" className="form-input" />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">SKU Lead Time (Days)</label>
            <input type="number" min="0" step="1" value={linkLeadTime} onChange={(e) => setLinkLeadTime(e.target.value)} placeholder="Override" className="form-input" />
          </div>
          <button type="submit" disabled={savingLink} className="btn-primary" style={{ width: '100%', padding: '10px 16px' }}>
            {savingLink ? 'Linking...' : 'Assign Product'}
          </button>
        </form>

        {linkedProducts.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
            No products assigned to this supplier yet.
          </div>
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Supplier SKU</th>
                  <th style={{ textAlign: 'right' }}>Purchase Price</th>
                  <th style={{ textAlign: 'right' }}>Effective Lead Time</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {linkedProducts.map((link) => {
                  const effLead = link.leadTimeDays ?? supplier.leadTimeDays;
                  return (
                    <tr key={link.id}>
                      <td>
                        <Link to={`/products/${link.productId}`} style={{ fontWeight: 700, color: '#0f172a', textDecoration: 'none' }}>
                          {link.product?.name || link.productId}
                        </Link>
                        <div style={{ fontSize: '11px', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>
                          {link.productId}{link.product?.category ? ` · ${link.product.category}` : ''}
                        </div>
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: '12.5px' }}>{link.supplierSku || '—'}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                        {link.unitPrice !== null && link.unitPrice !== undefined ? `$${Number(link.unitPrice).toFixed(2)}` : 'Unknown'}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                        {effLead !== null && effLead !== undefined ? `${effLead} days` : 'Unknown'}
                      </td>
                      <td>
                        <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 8px', borderRadius: '4px', background: link.active ? '#ecfdf5' : '#f1f5f9', color: link.active ? '#10b981' : '#64748b' }}>
                          {link.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          onClick={() => handleUnlinkProduct(link.productId)}
                          style={{ padding: '5px 10px', borderRadius: '6px', border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c', fontSize: '11.5px', fontWeight: 600, cursor: 'pointer' }}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Purchase Orders for this Supplier */}
      <div className="chart-card">
        <div className="chart-header">
          <div>
            <div className="chart-title">Purchase Orders with {supplier.name}</div>
            <div className="chart-subtitle">Recent procurement orders placed with this supplier</div>
          </div>
        </div>
        {purchaseOrders.length === 0 ? (
          <div style={{ padding: '20px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
            No purchase orders placed with this supplier yet.
          </div>
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>PO Number</th>
                  <th>Store</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Total Amount</th>
                  <th>Order Date</th>
                </tr>
              </thead>
              <tbody>
                {purchaseOrders.map((po) => (
                  <tr key={po.id} onClick={() => navigate(`/purchase-orders/${po.id}`)} style={{ cursor: 'pointer' }}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#2563eb' }}>{po.poNumber}</td>
                    <td>{po.store?.name || po.storeId}</td>
                    <td>{po.status}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>${Number(po.totalAmount).toFixed(2)}</td>
                    <td style={{ fontSize: '12px', color: '#64748b' }}>{new Date(po.orderDate).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
