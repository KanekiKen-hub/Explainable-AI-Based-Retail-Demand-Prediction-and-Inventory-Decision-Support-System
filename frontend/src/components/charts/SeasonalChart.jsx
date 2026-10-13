import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';

const SEASON_COLORS = {
  Winter: '#38bdf8',
  Spring: '#4ade80',
  Summer: '#fbbf24',
  Autumn: '#f97316',
};

export default function SeasonalChart({ data = [] }) {
  const chartData = data.length > 0 ? data : [
    { season: 'Winter', avgDemand: 142 },
    { season: 'Spring', avgDemand: 98 },
    { season: 'Summer', avgDemand: 110 },
    { season: 'Autumn', avgDemand: 128 },
  ];

  return (
    <div style={{ width: '100%', height: 260 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
          <XAxis dataKey="season" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={{ stroke: '#e2e8f0' }} tickLine={false} />
          <YAxis tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{
              backgroundColor: '#0f172a',
              borderRadius: '8px',
              border: 'none',
              color: '#ffffff',
              fontSize: '12px',
            }}
            formatter={(value) => [`${value} Units`, 'Average Seasonal Demand']}
          />
          <Bar dataKey="avgDemand" radius={[6, 6, 0, 0]}>
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={SEASON_COLORS[entry.season] || '#2563eb'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
