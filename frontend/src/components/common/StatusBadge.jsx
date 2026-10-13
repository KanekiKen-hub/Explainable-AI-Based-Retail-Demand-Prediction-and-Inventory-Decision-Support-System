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
      case 'OVERSTOCK':
        return {
          className: 'badge badge-overstock',
          label: 'Overstock Risk',
          icon: '◆',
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
    <span className={config.className}>
      <span>{config.icon}</span>
      <span>{config.label}</span>
    </span>
  );
}
