import React, { useState } from 'react';

const DISPLAY_LIMIT = 15;

function formatValue(value) {
  return Number(value).toLocaleString(undefined, {
    maximumFractionDigits: 4,
  });
}

export default function ShapChart({ factors = [] }) {
  const [showAll, setShowAll] = useState(false);
  const sortedFactors = [...factors].sort(
    (left, right) => Math.abs(right.shapValue) - Math.abs(left.shapValue),
  );
  const visibleFactors = showAll ? sortedFactors : sortedFactors.slice(0, DISPLAY_LIMIT);
  const maxMagnitude = Math.max(
    0,
    ...visibleFactors.map((item) => Math.abs(item.shapValue)),
  );

  if (sortedFactors.length === 0) {
    return (
      <div className="xai-notice" role="status" style={{ marginTop: '16px' }}>
        SHAP contributions are not available for this prediction.
      </div>
    );
  }

  return (
    <div style={{ marginTop: '16px' }}>
      <div style={{ marginBottom: '12px' }}>
        <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
          Local SHAP feature contributions
        </div>
        <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
          Feature value is the value passed to the model after preprocessing. SHAP contribution is measured in demand units.
        </div>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '640px' }}>
          <thead>
            <tr style={{ textAlign: 'left', color: '#64748b', fontSize: '11px', textTransform: 'uppercase' }}>
              <th style={{ padding: '10px 8px', borderBottom: '1px solid #e2e8f0' }}>Feature</th>
              <th style={{ padding: '10px 8px', borderBottom: '1px solid #e2e8f0', textAlign: 'right' }}>Feature value</th>
              <th style={{ padding: '10px 8px', borderBottom: '1px solid #e2e8f0' }}>SHAP contribution</th>
              <th style={{ padding: '10px 8px', borderBottom: '1px solid #e2e8f0' }}>Effect on prediction</th>
            </tr>
          </thead>
          <tbody>
            {visibleFactors.map((item) => {
              const increases = item.shapValue > 0;
              const decreases = item.shapValue < 0;
              const color = increases ? '#059669' : decreases ? '#dc2626' : '#64748b';
              const effect = increases
                ? 'Increases'
                : decreases
                  ? 'Decreases'
                  : 'No change';
              const width = maxMagnitude > 0
                ? (Math.abs(item.shapValue) / maxMagnitude) * 100
                : 0;

              return (
                <tr key={item.feature}>
                  <td style={{ padding: '10px 8px', borderBottom: '1px solid #f1f5f9', color: '#334155', fontSize: '12px', fontWeight: 600 }}>
                    {item.feature}
                  </td>
                  <td style={{ padding: '10px 8px', borderBottom: '1px solid #f1f5f9', textAlign: 'right', color: '#475569', fontFamily: 'var(--font-mono)', fontSize: '12px' }}>
                    {formatValue(item.featureValue)}
                  </td>
                  <td style={{ padding: '10px 8px', borderBottom: '1px solid #f1f5f9', minWidth: '190px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ minWidth: '72px', textAlign: 'right', color, fontFamily: 'var(--font-mono)', fontSize: '12px', fontWeight: 700 }}>
                        {item.shapValue > 0 ? '+' : ''}{formatValue(item.shapValue)}
                      </span>
                      <div style={{ height: '8px', flex: 1, background: '#f1f5f9', borderRadius: '999px', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${width}%`, background: color, borderRadius: '999px' }} />
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '10px 8px', borderBottom: '1px solid #f1f5f9', color, fontSize: '12px', fontWeight: 700 }}>
                    {effect}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {sortedFactors.length > DISPLAY_LIMIT && (
        <button
          type="button"
          onClick={() => setShowAll((current) => !current)}
          style={{
            marginTop: '12px',
            padding: '7px 12px',
            border: '1px solid #cbd5e1',
            borderRadius: '7px',
            background: '#ffffff',
            color: '#334155',
            fontSize: '12px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {showAll ? 'Show top contributions' : `Show all ${sortedFactors.length} features`}
        </button>
      )}
    </div>
  );
}
