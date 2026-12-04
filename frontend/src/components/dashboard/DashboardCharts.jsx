import React from 'react';
import { Link } from 'react-router-dom';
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

const INVENTORY_COLORS = {
  OUT_OF_STOCK: '#dc2626',
  REPLENISHMENT_REQUIRED: '#ea580c',
  INCOMING_STOCK: '#2563eb',
  LOW_STOCK: '#f59e0b',
  ADEQUATE_STOCK: '#10b981',
  NO_FORECAST: '#94a3b8',
  INSUFFICIENT_DATA: '#eab308',
};

const PO_STATUS_COLORS = {
  DRAFT: '#94a3b8',
  APPROVED: '#2563eb',
  ORDERED: '#7c3aed',
  PARTIALLY_RECEIVED: '#d97706',
  RECEIVED: '#059669',
  CANCELLED: '#ef4444',
};

function EmptyChartState({ title, description, linkTo, linkLabel }) {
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
      <div style={{ fontSize: '14px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
        {title}
      </div>
      <div style={{ fontSize: '12.5px', maxWidth: '300px', lineHeight: 1.5, marginBottom: linkTo ? '12px' : 0 }}>
        {description}
      </div>
      {linkTo && (
        <Link
          to={linkTo}
          style={{
            fontSize: '12.5px',
            fontWeight: 700,
            color: '#2563eb',
            textDecoration: 'none',
          }}
        >
          {linkLabel} →
        </Link>
      )}
    </div>
  );
}

export function InventoryDistributionChart({ distribution = [] }) {
  const nonZero = distribution.filter((item) => item.count > 0);
  if (nonZero.length === 0) {
    return (
      <EmptyChartState
        title="No Inventory Records Configured"
        description="Configure product–store inventory balances to monitor stock distribution."
        linkTo="/inventory"
        linkLabel="Configure Inventory"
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
            contentStyle={{
              backgroundColor: '#0f172a',
              borderRadius: '8px',
              border: 'none',
              color: '#ffffff',
              fontSize: '12px',
            }}
            formatter={(value, _name, item) => [
              `${value} pairs (${Number(item?.payload?.units ?? 0).toLocaleString()} units)`,
              'Inventory',
            ]}
          />
          <Bar dataKey="count" radius={[6, 6, 0, 0]}>
            {nonZero.map((entry) => (
              <Cell key={entry.status} fill={INVENTORY_COLORS[entry.status] || '#2563eb'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ForecastActivityChart({ data = [] }) {
  if (data.length === 0) {
    return (
      <EmptyChartState
        title="No Forecast Activity in Selected Period"
        description="Run a demand forecast to populate daily prediction activity and average predicted demand."
        linkTo="/forecast"
        linkLabel="Open Forecast Engine"
      />
    );
  }

  return (
    <div style={{ width: '100%', height: 240 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="liveForecastGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
          <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 11.5 }} axisLine={{ stroke: '#e2e8f0' }} tickLine={false} />
          <YAxis tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{
              backgroundColor: '#0f172a',
              borderRadius: '8px',
              border: 'none',
              color: '#ffffff',
              fontSize: '12px',
            }}
            formatter={(value, _name, item) => [
              `${value} avg units (${item?.payload?.forecastCount ?? 0} predictions)`,
              'Predicted Demand',
            ]}
          />
          <Area
            type="monotone"
            dataKey="avgPredictedDemand"
            stroke="#2563eb"
            strokeWidth={2.5}
            fillOpacity={1}
            fill="url(#liveForecastGrad)"
            dot={{ r: 4, fill: '#2563eb', strokeWidth: 2, stroke: '#ffffff' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryForecastChart({ data = [] }) {
  if (data.length === 0) {
    return (
      <EmptyChartState
        title="No Category Forecasts Yet"
        description="Persisted predictions will aggregate here by product category."
        linkTo="/forecast"
        linkLabel="Run a Forecast"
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
            contentStyle={{
              backgroundColor: '#0f172a',
              borderRadius: '8px',
              border: 'none',
              color: '#ffffff',
              fontSize: '12px',
            }}
            formatter={(value, _name, item) => [
              `${Number(value).toLocaleString()} avg units (${item?.payload?.forecastCount ?? 0} runs)`,
              'Avg Predicted Demand',
            ]}
          />
          <Bar dataKey="avgPredictedDemand" radius={[6, 6, 0, 0]} fill="#0d9488" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PurchaseOrderStatusChart({ breakdown = [] }) {
  const nonZero = breakdown.filter((item) => item.count > 0);
  if (nonZero.length === 0) {
    return (
      <EmptyChartState
        title="No Purchase Orders Recorded"
        description="Purchase orders raised from completed forecasts will summarize here by lifecycle stage."
        linkTo="/purchase-orders"
        linkLabel="View Purchase Orders"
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
            contentStyle={{
              backgroundColor: '#0f172a',
              borderRadius: '8px',
              border: 'none',
              color: '#ffffff',
              fontSize: '12px',
            }}
            formatter={(value, _name, item) => [
              `${value} orders (${Number(item?.payload?.outstandingUnits ?? 0).toLocaleString()} incoming units)`,
              'Purchase Orders',
            ]}
          />
          <Bar dataKey="count" radius={[6, 6, 0, 0]}>
            {nonZero.map((entry) => (
              <Cell key={entry.status} fill={PO_STATUS_COLORS[entry.status] || '#2563eb'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
