import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import StatusBadge from '../common/StatusBadge';
import { getDashboardInventoryAction } from '../../pages/Dashboard/dashboardHelpers';

const STATUS_TABS = [
  { key: 'ALL', label: 'All Items' },
  { key: 'OUT_OF_STOCK', label: 'Zero Stock' },
  { key: 'REPLENISHMENT_REQUIRED', label: 'Replenishment Needed' },
  { key: 'INCOMING_STOCK', label: 'Incoming Stock' },
  { key: 'LOW_STOCK', label: 'Low Stock' },
  { key: 'ADEQUATE_STOCK', label: 'Adequate Stock' },
  { key: 'NO_FORECAST', label: 'Awaiting Forecast' },
];

export default function InventoryStatusTable({ items = [] }) {
  const [filter, setFilter] = useState('ALL');

  const filteredItems = items.filter((item) => {
    if (filter === 'ALL') return true;
    return item.status === filter;
  });

  return (
    <div>
      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
        {STATUS_TABS.map((tab) => {
          const count =
            tab.key === 'ALL'
              ? items.length
              : items.filter((i) => i.status === tab.key).length;
          return (
            <button
              key={tab.key}
              type="button"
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
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div className="table-container">
        <table className="custom-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Store</th>
              <th style={{ textAlign: 'right' }}>Current Stock</th>
              <th style={{ textAlign: 'right' }}>Incoming PO</th>
              <th style={{ textAlign: 'right' }}>Latest Forecast</th>
              <th style={{ textAlign: 'right' }}>Reorder Level / Safety</th>
              <th style={{ textAlign: 'right' }}>ML Rec / Remaining Need</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan="9" style={{ textAlign: 'center', padding: '36px', color: '#94a3b8' }}>
                  No inventory records configured in PostgreSQL yet.{' '}
                  <Link to="/inventory" style={{ color: '#2563eb', fontWeight: 600 }}>
                    Configure Inventory →
                  </Link>
                </td>
              </tr>
            ) : filteredItems.length === 0 ? (
              <tr>
                <td colSpan="9" style={{ textAlign: 'center', padding: '32px', color: '#94a3b8' }}>
                  No inventory records match the selected status filter.
                </td>
              </tr>
            ) : (
              filteredItems.map((item) => (
                <tr key={item.id}>
                  <td>
                    <Link
                      to={`/products/${item.productId}`}
                      style={{ fontWeight: 700, color: '#0f172a', textDecoration: 'none' }}
                    >
                      {item.productName}
                    </Link>
                    <div style={{ fontSize: '11px', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>
                      {item.sku && item.sku !== item.productId ? `${item.productId} · SKU ${item.sku}` : item.productId} · {item.category}
                    </div>
                  </td>
                  <td>
                    <Link
                      to={`/stores/${item.storeId}`}
                      style={{ fontWeight: 600, color: '#0f172a', textDecoration: 'none' }}
                    >
                      {item.storeName}
                    </Link>
                    <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                      {item.storeId} · {item.storeRegion}
                    </div>
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                    {Number(item.currentStock).toLocaleString()} u
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: item.incomingOrderQty > 0 ? '#7c3aed' : '#94a3b8' }}>
                    {item.incomingOrderQty > 0 ? `+${item.incomingOrderQty} u` : '0 u'}
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                    {item.predictedDemand !== null && item.predictedDemand !== undefined ? (
                      <>
                        <span style={{ fontWeight: 600, color: '#0f172a' }}>
                          {Number(item.predictedDemand).toLocaleString()} u
                        </span>
                        {item.latestForecastDate && (
                          <div style={{ fontSize: '10.5px', color: '#94a3b8' }}>
                            {item.latestForecastDate}
                          </div>
                        )}
                      </>
                    ) : (
                      <span style={{ color: '#94a3b8' }}>—</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: '12px', color: '#475569' }}>
                    {item.reorderLevel !== null && item.reorderLevel !== undefined
                      ? `Min ${item.reorderLevel}`
                      : 'No min'}
                    {' / '}
                    {item.safetyStock !== null && item.safetyStock !== undefined
                      ? `Buf ${item.safetyStock}`
                      : 'Buf —'}
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
                    {(() => {
                      const remaining =
                        item.remainingReplenishment !== undefined
                          ? item.remainingReplenishment
                          : item.recommendedOrder;
                      if (remaining === null || remaining === undefined) {
                        return <span style={{ color: '#94a3b8', fontSize: '12px' }}>Needs forecast</span>;
                      }
                      return (
                        <>
                          {remaining > 0 ? (
                            <strong style={{ color: '#b91c1c' }}>+{remaining} u</strong>
                          ) : (
                            <strong style={{ color: item.incomingOrderQty > 0 ? '#1d4ed8' : '#10b981' }}>
                              0 u{item.incomingOrderQty > 0 ? ' (Covered)' : ''}
                            </strong>
                          )}
                          {item.originalRecommendedOrderQty !== null &&
                            item.originalRecommendedOrderQty !== undefined && (
                              <div style={{ fontSize: '10.5px', color: '#64748b', whiteSpace: 'nowrap' }}>
                                ML Rec: {item.originalRecommendedOrderQty} u
                              </div>
                            )}
                        </>
                      );
                    })()}
                  </td>
                  <td>
                    <StatusBadge status={item.status} />
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {(() => {
                      const action = getDashboardInventoryAction(item);
                      if (action.type === 'CREATE_PO') {
                        return (
                          <Link
                            to={action.to}
                            style={{
                              display: 'inline-block',
                              padding: '6px 12px',
                              borderRadius: '6px',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              textDecoration: 'none',
                              backgroundColor: '#2563eb',
                              color: '#ffffff',
                            }}
                          >
                            {action.label}
                          </Link>
                        );
                      }
                      if (action.type === 'INCOMING_COVERED') {
                        return (
                          <Link
                            to={action.to}
                            style={{
                              display: 'inline-block',
                              padding: '6px 12px',
                              borderRadius: '6px',
                              fontSize: '11.5px',
                              fontWeight: 600,
                              textDecoration: 'none',
                              border: '1px solid #bfdbfe',
                              backgroundColor: '#eff6ff',
                              color: '#1d4ed8',
                            }}
                          >
                            {action.label}
                          </Link>
                        );
                      }
                      return (
                        <Link
                          to={action.to}
                          style={{
                            display: 'inline-block',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            textDecoration: 'none',
                            border: '1px solid #cbd5e1',
                            backgroundColor: '#ffffff',
                            color: '#334155',
                          }}
                        >
                          {action.label}
                        </Link>
                      );
                    })()}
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
