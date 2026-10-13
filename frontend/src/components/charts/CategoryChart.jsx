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

const COLORS = ['#2563eb', '#0d9488', '#8b5cf6', '#f59e0b', '#64748b'];

export default function CategoryChart({ data = [] }) {
  const chartData = data.length > 0 ? data : [
    { category: 'Electronics', demand: 1450 },
    { category: 'Clothing', demand: 1120 },
    { category: 'Groceries', demand: 980 },
    { category: 'Toys', demand: 740 },
    { category: 'Furniture', demand: 610 },
  ];

  return (
    <div style={{ width: '100%', height: 260 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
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
            formatter={(value) => [`${value} Units`, 'Category Demand']}
          />
          <Bar dataKey="demand" radius={[6, 6, 0, 0]}>
            {chartData.map((_, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
