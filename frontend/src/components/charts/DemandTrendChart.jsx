import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

export default function DemandTrendChart({ data = [] }) {
  const chartData = data.length > 0 ? data : [
    { month: 'Jan', demand: 82 },
    { month: 'Feb', demand: 88 },
    { month: 'Mar', demand: 95 },
    { month: 'Apr', demand: 104 },
    { month: 'May', demand: 98 },
    { month: 'Jun', demand: 112 },
    { month: 'Jul', demand: 120 },
    { month: 'Aug', demand: 115 },
    { month: 'Sep', demand: 108 },
    { month: 'Oct', demand: 125 },
    { month: 'Nov', demand: 142 },
    { month: 'Dec', demand: 168 },
  ];

  return (
    <div style={{ width: '100%', height: 260 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="demandGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#2563eb" stopOpacity={0.4} />
              <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
          <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={{ stroke: '#e2e8f0' }} tickLine={false} />
          <YAxis tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{
              backgroundColor: '#0f172a',
              borderRadius: '8px',
              border: 'none',
              color: '#ffffff',
              fontSize: '12px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
            }}
            formatter={(value) => [`${value} Units`, 'Average Demand']}
          />
          <Area
            type="monotone"
            dataKey="demand"
            stroke="#2563eb"
            strokeWidth={3}
            fillOpacity={1}
            fill="url(#demandGradient)"
            dot={{ r: 4, fill: '#2563eb', strokeWidth: 2, stroke: '#ffffff' }}
            activeDot={{ r: 6, fill: '#1d4ed8' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
