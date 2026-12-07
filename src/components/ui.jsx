import { useEffect, useState } from 'react';
import { STATUS } from '../lib/status.js';

/** Status pill: always a text label, never color alone. */
export function StatusPill({ status }) {
  if (!status) return <span className="pill none">No schedule</span>;
  return <span className={`pill ${status}`}>{STATUS[status].label}</span>;
}

export function Stat({ label, children, tone }) {
  return (
    <div className="stat">
      <span className="k">{label}</span>
      <span className={`v ${tone ? `t-${tone}` : ''}`} style={tone === 'accent' ? { color: 'var(--accent)' } : undefined}>
        {children}
      </span>
    </div>
  );
}

export function ProgressBar({ pct, status, thick, color }) {
  return (
    <div className={`bar ${thick ? 'thick' : ''}`} role="presentation">
      <div className={color ? undefined : `bg-${status || 'ok'}`} style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export function Dialog({ title, onClose, children, className = '' }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`dialog ${className}`} role="dialog" aria-modal="true" aria-label={title}>
        {title && (
          <div className="panel-head">
            <h2>{title}</h2>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              ✕
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

/** Tiny toast; set `message` to show it for a few seconds. */
export function useToast() {
  const [message, setMessage] = useState(null);
  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(() => setMessage(null), 3500);
    return () => clearTimeout(t);
  }, [message]);
  const node = message ? (
    <div className="toast" role="status">
      {message}
    </div>
  ) : null;
  return [node, setMessage];
}

export function confirmDelete(what) {
  return window.confirm(`Delete ${what}? This can't be undone.`);
}
