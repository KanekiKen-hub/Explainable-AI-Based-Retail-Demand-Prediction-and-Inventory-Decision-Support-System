import React from 'react';

export default function KpiCard({ title, value, unit = '', trend, trendType = 'up', icon, color = 'blue' }) {
  const getIconBg = () => {
    switch (color) {
      case 'blue':
        return { bg: 'rgba(37, 99, 235, 0.1)', color: '#2563eb' };
      case 'teal':
        return { bg: 'rgba(13, 148, 136, 0.1)', color: '#0d9488' };
      case 'emerald':
        return { bg: 'rgba(16, 185, 129, 0.1)', color: '#10b981' };
      case 'purple':
        return { bg: 'rgba(139, 92, 246, 0.1)', color: '#8b5cf6' };
      case 'amber':
        return { bg: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b' };
      default:
        return { bg: 'rgba(37, 99, 235, 0.1)', color: '#2563eb' };
    }
  };

  const style = getIconBg();

  return (
    <div className="kpi-card">
      <div className="kpi-card-header">
        <span className="kpi-card-title">{title}</span>
        <div className="kpi-icon-wrapper" style={{ backgroundColor: style.bg, color: style.color }}>
          {icon}
        </div>
      </div>
      <div className="kpi-value">
        {typeof value === 'number' ? value.toLocaleString() : value}
        {unit && <span style={{ fontSize: '15px', fontWeight: 500, color: '#64748b', marginLeft: '4px' }}>{unit}</span>}
      </div>
      {trend && (
        <div className="kpi-trend" style={{ color: trendType === 'up' ? '#10b981' : trendType === 'down' ? '#ef4444' : '#64748b' }}>
          <span>{trendType === 'up' ? '↗' : trendType === 'down' ? '↘' : '→'}</span>
          <span>{trend}</span>
        </div>
      )}
    </div>
  );
}
