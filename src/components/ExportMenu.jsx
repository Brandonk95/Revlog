import { useEffect, useRef, useState } from 'react';
import { useData } from '../lib/store.jsx';

/**
 * "Export" button with a small menu.
 * items: [{ label, hint, run: async () => {} }]
 */
export default function ExportMenu({ items, label = 'Export' }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(null);
  const ref = useRef(null);
  const { clearError } = useData();

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  async function run(item) {
    setBusy(item.label);
    try {
      clearError();
      await item.run();
      setOpen(false);
    } catch (err) {
      console.error(err);
      alert(`Export failed: ${err.message}`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="menu-wrap" ref={ref}>
      <button type="button" className="btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {busy ? 'Exporting…' : label}
      </button>
      {open && (
        <div className="menu" role="menu">
          {items.map((it) => (
            <button key={it.label} type="button" role="menuitem" disabled={!!busy} onClick={() => run(it)}>
              <b>{it.label}</b>
              {it.hint && <small>{it.hint}</small>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
