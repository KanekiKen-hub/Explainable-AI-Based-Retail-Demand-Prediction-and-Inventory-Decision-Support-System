import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import InventoryStatusTable from '../../components/inventory/InventoryStatusTable';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { mergeInventoryData } from '../../utils/inventoryStorage';

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'REORDER_RECOMMENDED', label: 'Reorder Required' },
  { key: 'LOW_STOCK', label: 'Low Stock' },
  { key: 'HEALTHY_STOCK', label: 'Healthy' },
  { key: 'OVERSTOCK', label: 'Overstock' },
];


export default function Inventory() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      const res = await api.getStats();
      if (res.success && res.data?.inventoryOverview) {
        setItems(mergeInventoryData(res.data.inventoryOverview));
      }
      setLoading(false);
    }
    loadData();
  }, []);

  const filteredItems = items.filter((item) => {
    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    const matchesSearch =
      item.product.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.store.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.id.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const counts = {
    ALL: items.length,
    REORDER_RECOMMENDED: items.filter((i) => i.status === 'REORDER_RECOMMENDED').length,
    LOW_STOCK: items.filter((i) => i.status === 'LOW_STOCK').length,
    HEALTHY_STOCK: items.filter((i) => i.status === 'HEALTHY_STOCK').length,
    OVERSTOCK: items.filter((i) => i.status === 'OVERSTOCK').length,
  };

  if (loading) return <LoadingSpinner message="Loading inventory status..." />;

  return (
    <div className="page-container">
      {/* Status Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '24px' }}>
        {[
          { key: 'REORDER_RECOMMENDED', label: 'Reorder Required', color: '#ef4444', bg: '#fef2f2', desc: 'Stock < Demand + Buffer' },
          { key: 'LOW_STOCK', label: 'Low Stock', color: '#d97706', bg: '#fffbeb', desc: 'Coverage below 60%' },
          { key: 'HEALTHY_STOCK', label: 'Healthy Stock', color: '#059669', bg: '#ecfdf5', desc: 'Optimal coverage (1–1.5×)' },
          { key: 'OVERSTOCK', label: 'Overstock Risk', color: '#7c3aed', bg: '#f5f3ff', desc: 'Excess holding cost (>1.5×)' },
        ].map((s) => (
          <button
            key={s.key}
            onClick={() => setStatusFilter(statusFilter === s.key ? 'ALL' : s.key)}
            style={{
              textAlign: 'left',
              backgroundColor: s.bg,
              borderRadius: '10px',
              border: `1px solid ${statusFilter === s.key ? s.color : 'transparent'}`,
              padding: '16px 18px',
              cursor: 'pointer',
              borderLeft: `4px solid ${s.color}`,
              transition: 'all 0.15s',
              boxShadow: statusFilter === s.key ? `0 0 0 2px ${s.color}33` : 'none',
            }}
          >
            <div style={{ fontSize: '11px', textTransform: 'uppercase', color: s.color, fontWeight: 700, letterSpacing: '0.04em', marginBottom: '4px' }}>
              {s.label}
            </div>
            <div style={{ fontSize: '26px', fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>
              {counts[s.key]}
              <span style={{ fontSize: '14px', fontWeight: 500, color: '#64748b', marginLeft: '4px' }}>SKUs</span>
            </div>
            <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>{s.desc}</div>
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setStatusFilter(f.key)}
              style={{
                padding: '6px 14px',
                borderRadius: '20px',
                border: '1px solid',
                borderColor: statusFilter === f.key ? '#2563eb' : '#e2e8f0',
                backgroundColor: statusFilter === f.key ? '#eff6ff' : '#ffffff',
                color: statusFilter === f.key ? '#1d4ed8' : '#64748b',
                fontWeight: statusFilter === f.key ? 700 : 500,
                fontSize: '12px',
                cursor: 'pointer',
                transition: 'all 0.15s',
              }}
            >
              {f.label}
              <span style={{ marginLeft: '5px', opacity: 0.7 }}>({counts[f.key] ?? items.length})</span>
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            padding: '8px 12px',
            width: '260px',
          }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
            </svg>
            <input
              type="text"
              placeholder="Search by SKU, product or store..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '13px', color: '#0f172a', width: '100%' }}
            />
          </div>
          <div style={{ fontSize: '12px', color: '#94a3b8', whiteSpace: 'nowrap' }}>
            {filteredItems.length} of {items.length} items
          </div>
        </div>
      </div>

      <InventoryStatusTable items={filteredItems} />
    </div>
  );
}
