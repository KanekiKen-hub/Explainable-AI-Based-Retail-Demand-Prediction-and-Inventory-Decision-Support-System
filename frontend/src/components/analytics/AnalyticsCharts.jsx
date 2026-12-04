import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';

function AnalyticsEmptyState({ title, message }) {
  return (
    <div
      style={{
        height: 240,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        background: '#f8fafc',
        border: '1px dashed #cbd5e1',
        borderRadius: '10px',
        padding: '20px',
        color: '#64748b',
      }}
    >
      <div style={{ fontSize: '14px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
        {title}
      </div>
      <div style={{ fontSize: '12.5px', maxWidth: '340px', lineHeight: 1.5 }}>{message}</div>
    </div>
  );
}

export function LiveDemandTrendChart({ data = [] }) {
  if (data.length === 0) {
    return (
      <AnalyticsEmptyState
        title="No Forecast Trend Data"
        message="No persisted demand predictions exist in this date window."
      />
    );
  }
  return (
    <div style={{ width: '100%', height: 240 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="analyticsDemandGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
          <XAxis dataKey="bucket" tick={{ fill: '#64748b', fontSize: 11.5 }} axisLine={{ stroke: '#e2e8f0' }} tickLine={false} />
          <YAxis tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', border: 'none', color: '#fff', fontSize: '12px' }}
            formatter={(val, _name, item) => [
              `${val} avg u (${item?.payload?.forecastCount ?? 0} predictions)`,
              'Predicted Demand',
            ]}
          />
          <Area
            type="monotone"
            dataKey="avgPredictedDemand"
            stroke="#2563eb"
            strokeWidth={2.5}
            fill="url(#analyticsDemandGrad)"
            dot={{ r: 4, fill: '#2563eb', stroke: '#fff', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryDemandBarChart({ data = [] }) {
  if (data.length === 0) {
    return (
      <AnalyticsEmptyState
        title="No Category Forecast Data"
        message="Run predictions across categories to view predicted demand distribution."
      />
    );
  }
  return (
    <div style={{ width: '100%', height: 240 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
          <XAxis dataKey="category" tick={{ fill: '#64748b', fontSize: 11.5 }} axisLine={{ stroke: '#e2e8f0' }} tickLine={false} />
          <YAxis tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', border: 'none', color: '#fff', fontSize: '12px' }}
            formatter={(val, _name, item) => [
              `${val} avg u (${item?.payload?.uniqueProducts ?? 0} SKUs · ${item?.payload?.forecastCount ?? 0} runs)`,
              'Avg Predicted Demand',
            ]}
          />
          <Bar dataKey="avgPredictedDemand" radius={[6, 6, 0, 0]} fill="#0d9488" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StoreStockChart({ data = [] }) {
  if (data.length === 0) {
    return (
      <AnalyticsEmptyState
        title="No Store Inventory Positions"
        message="No store inventory positions match the selected filter."
      />
    );
  }
  return (
    <div style={{ width: '100%', height: 240 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
          <XAxis dataKey="storeId" tick={{ fill: '#64748b', fontSize: 11.5 }} axisLine={{ stroke: '#e2e8f0' }} tickLine={false} />
          <YAxis tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', border: 'none', color: '#fff', fontSize: '12px' }}
            formatter={(val, _name, item) => [
              `${Number(val).toLocaleString()} on-hand u (+${item?.payload?.incomingUnits ?? 0} incoming)`,
              item?.payload?.storeName || 'Store',
            ]}
          />
          <Bar dataKey="totalStockUnits" radius={[6, 6, 0, 0]} fill="#2563eb" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const PO_COLORS = {
  DRAFT: '#94a3b8',
  APPROVED: '#2563eb',
  ORDERED: '#7c3aed',
  PARTIALLY_RECEIVED: '#d97706',
  RECEIVED: '#059669',
  CANCELLED: '#ef4444',
};

export function ProcurementStatusBarChart({ data = [] }) {
  const nonZero = data.filter((item) => item.orderCount > 0);
  if (nonZero.length === 0) {
    return (
      <AnalyticsEmptyState
        title="No Purchase Orders in Window"
        message="Raise forecast-driven purchase orders to analyze ordering variance and lifecycle flow."
      />
    );
  }
  return (
    <div style={{ width: '100%', height: 240 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={nonZero} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
          <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 11.5 }} axisLine={{ stroke: '#e2e8f0' }} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', border: 'none', color: '#fff', fontSize: '12px' }}
            formatter={(val, _name, item) => [
              `${val} orders (${item?.payload?.orderedUnits ?? 0} ordered · ${item?.payload?.outstandingIncomingUnits ?? 0} incoming)`,
              'PO Status',
            ]}
          />
          <Bar dataKey="orderCount" radius={[6, 6, 0, 0]}>
            {nonZero.map((entry) => (
              <Cell key={entry.status} fill={PO_COLORS[entry.status] || '#2563eb'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
