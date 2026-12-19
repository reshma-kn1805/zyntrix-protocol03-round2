import React from 'react';
import { X, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ToastHost: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="toast-container" aria-live="polite" aria-atomic="true">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`toast toast-${t.kind}`}
          role="status"
        >
          {t.kind === 'alert' || t.kind === 'warning' ? (
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1, color: '#FFD699' }} />
          ) : t.kind === 'success' ? (
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 1, color: '#2FC79A' }} />
          ) : (
            <Info size={18} style={{ flexShrink: 0, marginTop: 1, color: '#22D3EE' }} />
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700 }}>{t.title}</div>
            {t.detail && (
              <div style={{ color: '#CFE0F5', marginTop: 2 }}>{t.detail}</div>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#CFE0F5',
              cursor: 'pointer',
              padding: 2,
              minWidth: 28,
              minHeight: 28,
            }}
          >
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
};

