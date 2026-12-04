import React from 'react';

export default function StatusBadge({ status }) {
  const getBadgeConfig = () => {
    switch (status) {
      case 'HEALTHY_STOCK':
        return {
          className: 'badge badge-healthy',
          label: 'Healthy Stock',
          icon: '●',
        };
      case 'ADEQUATE_STOCK':
        return {
          className: 'badge badge-healthy',
          label: 'Adequate Stock',
          icon: '●',
        };
      case 'LOW_STOCK':
        return {
          className: 'badge badge-low',
          label: 'Low Stock',
          icon: '▲',
        };
      case 'REORDER_RECOMMENDED':
        return {
          className: 'badge badge-reorder',
          label: 'Reorder Recommended',
          icon: '⚠',
        };
      case 'REPLENISHMENT_REQUIRED':
        return {
          className: 'badge badge-reorder',
          label: 'Replenishment Required',
          icon: '⚠',
        };
      case 'OUT_OF_STOCK':
        return {
          className: 'badge badge-reorder',
          label: 'Out of Stock',
          icon: '✕',
        };
      case 'INCOMING_STOCK':
        return {
          className: 'badge',
          style: {
            backgroundColor: '#eff6ff',
            color: '#1d4ed8',
            border: '1px solid #bfdbfe',
          },
          label: 'Incoming Stock',
          icon: '⇣',
        };
      case 'OVERSTOCK':
        return {
          className: 'badge badge-overstock',
          label: 'Overstock Risk',
          icon: '◆',
        };
      case 'NO_FORECAST':
        return {
          className: 'badge',
          style: {
            backgroundColor: '#f1f5f9',
            color: '#475569',
            border: '1px solid #cbd5e1',
          },
          label: 'No Forecast',
          icon: '○',
        };
      case 'INSUFFICIENT_DATA':
        return {
          className: 'badge',
          style: {
            backgroundColor: '#fefce8',
            color: '#854d0e',
            border: '1px solid #fef08a',
          },
          label: 'Insufficient Data',
          icon: '?',
        };
      default:
        return {
          className: 'badge',
          label: status || 'Unknown',
          icon: '○',
        };
    }
  };

  const config = getBadgeConfig();

  return (
    <span className={config.className} style={config.style}>
      <span>{config.icon}</span>
      <span>{config.label}</span>
    </span>
  );
}
