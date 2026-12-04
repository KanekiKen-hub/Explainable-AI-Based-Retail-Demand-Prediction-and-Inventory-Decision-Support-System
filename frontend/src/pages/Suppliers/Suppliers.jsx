import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';

export default function Suppliers() {
  const navigate = useNavigate();
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [reloadTick, setReloadTick] = useState(0);

  const [name, setName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [leadTimeDays, setLeadTimeDays] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState(null);
  const [createSuccess, setCreateSuccess] = useState(null);
  const [togglingId, setTogglingId] = useState(null);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchSuppliers() {
      const res = await api.getSuppliers();
      if (cancelled) return;
      if (res.success) {
        setSuppliers(Array.isArray(res.data) ? res.data : []);
      } else {
        setError(res.error || 'Unable to load suppliers from database.');
      }
      setLoading(false);
    }
    fetchSuppliers();
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const handleCreateSupplier = async (e) => {
    e.preventDefault();
    setCreateError(null);
    setCreateSuccess(null);

    if (!name.trim()) {
      setCreateError('Supplier name is required.');
      return;
    }

    const payload = {
      name: name.trim(),
      ...(contactPerson.trim() ? { contactPerson: contactPerson.trim() } : {}),
      ...(email.trim() ? { email: email.trim() } : {}),
      ...(phone.trim() ? { phone: phone.trim() } : {}),
      ...(address.trim() ? { address: address.trim() } : {}),
    };

    if (leadTimeDays.trim() !== '') {
      const parsedLead = Number(leadTimeDays);
      if (!Number.isInteger(parsedLead) || parsedLead < 0) {
        setCreateError('Lead time must be a non-negative whole number of days.');
        return;
      }
      payload.leadTimeDays = parsedLead;
    }

    setCreating(true);
    const res = await api.createSupplier(payload);
    setCreating(false);

    if (!res.success) {
      setCreateError(res.error || 'Failed to create supplier.');
      return;
    }

    setCreateSuccess(`Supplier "${res.data.name}" created. Open its detail page to link supplied products.`);
    setName('');
    setContactPerson('');
    setEmail('');
    setPhone('');
    setAddress('');
    setLeadTimeDays('');
    triggerReload();
  };

  const handleToggleActive = async (e, supplier) => {
    e.stopPropagation();
    setTogglingId(supplier.id);
    const res = await api.setSupplierActive(supplier.id, !supplier.active);
    setTogglingId(null);
    if (!res.success) {
      setError(res.error || 'Failed to update supplier status.');
      return;
    }
    triggerReload();
  };

  if (loading) return <LoadingSpinner message="Loading suppliers..." />;

  if (error) {
    return (
      <div className="page-container">
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', padding: '24px', marginTop: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontWeight: 700, color: '#b91c1c', marginBottom: '4px' }}>Failed to Load Suppliers</div>
            <div style={{ fontSize: '13.5px', color: '#64748b' }}>{error}</div>
          </div>
          <button
            type="button"
            onClick={triggerReload}
            style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #fca5a5', background: '#ffffff', color: '#b91c1c', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const filtered = suppliers.filter((s) => {
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'ACTIVE' && s.active) ||
      (statusFilter === 'INACTIVE' && !s.active);
    const q = search.toLowerCase();
    const matchesSearch =
      (s.name || '').toLowerCase().includes(q) ||
      (s.id || '').toLowerCase().includes(q) ||
      (s.contactPerson || '').toLowerCase().includes(q) ||
      (s.email || '').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const activeCount = suppliers.filter((s) => s.active).length;
  const totalProductLinks = suppliers.reduce((sum, s) => sum + Number(s.productCount || 0), 0);

  return (
    <div className="page-container">
      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '14px', marginBottom: '24px' }}>
        {[
          { label: 'Total Suppliers', value: suppliers.length, unit: 'database records', color: '#2563eb' },
          { label: 'Active Suppliers', value: activeCount, unit: 'eligible for POs', color: '#10b981' },
          { label: 'Product–Supplier Links', value: totalProductLinks, unit: 'SKU assignments', color: '#0d9488' },
        ].map((stat) => (
          <div key={stat.label} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '16px 18px', boxShadow: 'var(--shadow-xs)' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#94a3b8', marginBottom: '6px' }}>{stat.label}</div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: stat.color }}>{stat.value}</div>
            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>{stat.unit}</div>
          </div>
        ))}
      </div>

      {/* Add Supplier Card */}
      <div className="chart-card" style={{ marginBottom: '24px' }}>
        <div className="chart-header">
          <div>
            <div className="chart-title">Register New Supplier</div>
            <div className="chart-subtitle">Create a real supplier record and link supplied SKUs on its detail page</div>
          </div>
        </div>

        {createError && (
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '10px 14px', borderRadius: '8px', fontSize: '13px', marginBottom: '14px' }}>
            ⚠️ {createError}
          </div>
        )}
        {createSuccess && (
          <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', padding: '10px 14px', borderRadius: '8px', fontSize: '13px', marginBottom: '14px' }}>
            ✓ {createSuccess}
          </div>
        )}

        <form onSubmit={handleCreateSupplier} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', alignItems: 'end' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Supplier Name *</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Acme Distribution" className="form-input" />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Contact Person</label>
            <input type="text" value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} placeholder="Optional" className="form-input" />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Optional" className="form-input" />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Phone</label>
            <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Optional" className="form-input" />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Address</label>
            <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Optional" className="form-input" />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Lead Time (Days)</label>
            <input type="number" min="0" step="1" value={leadTimeDays} onChange={(e) => setLeadTimeDays(e.target.value)} placeholder="If known" className="form-input" />
          </div>
          <button type="submit" disabled={creating} className="btn-primary" style={{ width: '100%', padding: '10px 16px' }}>
            {creating ? 'Creating...' : 'Create Supplier'}
          </button>
        </form>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: '6px' }}>
          {[
            { key: 'ALL', label: `All (${suppliers.length})` },
            { key: 'ACTIVE', label: `Active (${activeCount})` },
            { key: 'INACTIVE', label: `Inactive (${suppliers.length - activeCount})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              style={{
                padding: '6px 14px',
                borderRadius: '20px',
                border: '1px solid',
                borderColor: statusFilter === tab.key ? '#2563eb' : '#e2e8f0',
                backgroundColor: statusFilter === tab.key ? '#eff6ff' : '#ffffff',
                color: statusFilter === tab.key ? '#1d4ed8' : '#64748b',
                fontWeight: statusFilter === tab.key ? 700 : 500,
                fontSize: '12px',
                cursor: 'pointer',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px 12px', width: '240px' }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
          <input
            type="text"
            placeholder="Search suppliers..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '13px', color: '#0f172a', width: '100%' }}
          />
        </div>
      </div>

      {/* Suppliers Table */}
      <div className="table-container">
        <table className="custom-table">
          <thead>
            <tr>
              <th>Supplier</th>
              <th>Contact</th>
              <th style={{ textAlign: 'right' }}>Lead Time</th>
              <th style={{ textAlign: 'right' }}>Products Supplied</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {suppliers.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                  No suppliers registered yet. Create a supplier above and link products to enable purchase orders.
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                  No suppliers match your filters.
                </td>
              </tr>
            ) : (
              filtered.map((s) => (
                <tr
                  key={s.id}
                  onClick={() => navigate(`/suppliers/${s.id}`)}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = '')}
                >
                  <td>
                    <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '13.5px' }}>{s.name}</div>
                    <div style={{ fontSize: '11px', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>{s.id}</div>
                  </td>
                  <td>
                    <div style={{ fontSize: '13px', color: '#334155' }}>{s.contactPerson || '—'}</div>
                    <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                      {[s.email, s.phone].filter(Boolean).join(' · ') || 'No email/phone'}
                    </div>
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                    {s.leadTimeDays !== null && s.leadTimeDays !== undefined ? `${s.leadTimeDays} days` : 'Unknown'}
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                    {s.productCount ?? 0}
                  </td>
                  <td>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '3px 8px',
                        borderRadius: '4px',
                        background: s.active ? '#ecfdf5' : '#f1f5f9',
                        color: s.active ? '#10b981' : '#64748b',
                        border: `1px solid ${s.active ? '#6ee7b7' : '#cbd5e1'}`,
                      }}
                    >
                      {s.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      disabled={togglingId === s.id}
                      onClick={(e) => handleToggleActive(e, s)}
                      style={{
                        padding: '5px 10px',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        background: '#ffffff',
                        color: '#334155',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {s.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
