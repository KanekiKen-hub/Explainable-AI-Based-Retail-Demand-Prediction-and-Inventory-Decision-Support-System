import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
    this.setState({ error, errorInfo });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          padding: '40px',
          fontFamily: 'Inter, system-ui, sans-serif',
          background: '#fff1f2',
          minHeight: '100vh',
          color: '#9f1239'
        }}>
          <h1 style={{ fontSize: '22px', fontWeight: 800, marginBottom: '12px' }}>
            ⚠️ UI Component Render Error
          </h1>
          <p style={{ fontSize: '14px', marginBottom: '20px', color: '#be123c' }}>
            An unexpected error occurred while rendering the dashboard.
          </p>
          <div style={{
            background: '#ffffff',
            border: '1px solid #fecdd3',
            borderRadius: '12px',
            padding: '20px',
            boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
            marginBottom: '20px'
          }}>
            <h3 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '8px', color: '#881337' }}>
              Error Details:
            </h3>
            <pre style={{
              fontFamily: 'monospace',
              fontSize: '13px',
              color: '#e11d48',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-all'
            }}>
              {this.state.error?.toString()}
            </pre>
          </div>
          {this.state.errorInfo?.componentStack && (
            <div style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '12px',
              padding: '20px'
            }}>
              <h3 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '8px', color: '#334155' }}>
                Component Stack:
              </h3>
              <pre style={{
                fontFamily: 'monospace',
                fontSize: '12px',
                color: '#64748b',
                whiteSpace: 'pre-wrap'
              }}>
                {this.state.errorInfo.componentStack}
              </pre>
            </div>
          )}
          <button
            onClick={() => window.location.reload()}
            style={{
              marginTop: '20px',
              padding: '10px 20px',
              backgroundColor: '#e11d48',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            Reload Page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
