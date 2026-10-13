import React, { useState } from 'react';
import StatusBadge from '../common/StatusBadge';

export default function InventoryStatusTable({ items = [] }) {
  const [filter, setFilter] = useState('ALL');
  const [orderedIds, setOrderedIds] = useState(new Set());

  const filteredItems = items.filter((item) => {
    if (filter === 'ALL') return true;
    return item.status === filter;
  });

  const handleOrderClick = (id) => {
    setOrderedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <div>
      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
        {[
          { key: 'ALL', label: 'All Items' },
          { key: 'REORDER_RECOMMENDED', label: 'Reorder Needed' },
          { key: 'LOW_STOCK', label: 'Low Stock' },
          { key: 'HEALTHY_STOCK', label: 'Healthy Stock' },
          { key: 'OVERSTOCK', label: 'Overstock' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            style={{
              padding: '6px 14px',
              borderRadius: '20px',
              border: '1px solid',
              borderColor: filter === tab.key ? '#2563eb' : '#e2e8f0',
              backgroundColor: filter === tab.key ? '#eff6ff' : '#ffffff',
              color: filter === tab.key ? '#1d4ed8' : '#64748b',
              fontWeight: filter === tab.key ? 700 : 500,
              fontSize: '12.5px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="table-container">
        <table className="custom-table">
          <thead>
            <tr>
              <th>SKU / Product</th>
              <th>Assigned Store</th>
              <th>Current Stock</th>
              <th>Forecast Demand</th>
              <th>Buffer</th>
              <th>Recommended Order</th>
              <th>Inventory Status</th>
              <th style={{ textAlign: 'right' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredItems.map((item) => {
              const isOrdered = orderedIds.has(item.id);
              return (
                <tr key={item.id}>
                  <td>
                    <strong style={{ color: '#0f172a' }}>{item.product}</strong>
                    <span style={{ display: 'block', fontSize: '11px', color: '#94a3b8' }}>ID: {item.id}</span>
                  </td>
                  <td>{item.store}</td>
                  <td>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{item.currentStock}</span> units
                  </td>
                  <td>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{item.predictedDemand}</span> units
                  </td>
                  <td>{item.safetyStock} units</td>
                  <td>
                    <strong style={{ color: item.recommendedOrder > 0 ? '#b91c1c' : '#10b981', fontFamily: 'var(--font-mono)' }}>
                      {item.recommendedOrder > 0 ? `+${item.recommendedOrder} units` : '0 units'}
                    </strong>
                  </td>
                  <td>
                    <StatusBadge status={item.status} />
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {item.recommendedOrder > 0 ? (
                      <button
                        onClick={() => handleOrderClick(item.id)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '6px',
                          fontSize: '11.5px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: 'none',
                          backgroundColor: isOrdered ? '#dcfce7' : '#2563eb',
                          color: isOrdered ? '#15803d' : '#ffffff',
                          transition: 'all 0.2s',
                        }}
                      >
                        {isOrdered ? '✓ PO Issued' : 'Create PO'}
                      </button>
                    ) : (
                      <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>Optimal</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
