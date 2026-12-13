import { useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

// App-wide toast that outlives the component that raised it (so an Undo still
// works after the row it came from has re-sorted or disappeared).
// Call toast('Saved') or toast('Marked done', { label: 'Undo', run: fn }) from anywhere.

let current = null;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export function toast(text, action, { duration } = {}) {
  current = { id: Date.now() + Math.random(), text, action, duration };
  emit();
}

function dismiss(id) {
  if (current?.id === id) {
    current = null;
    emit();
  }
}

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export default function Toaster() {
  const t = useSyncExternalStore(subscribe, () => current);
  useEffect(() => {
    if (!t) return undefined;
    const timer = setTimeout(() => dismiss(t.id), t.duration || (t.action ? 7000 : 3500));
    return () => clearTimeout(timer);
  }, [t]);
  if (!t) return null;
  return createPortal(
    <div className="toast ok" role="status" key={t.id}>
      <span className="toast-check" aria-hidden="true">
        ✓
      </span>
      {t.text}
      {t.action && (
        <button
          type="button"
          className="toast-action"
          onClick={() => {
            dismiss(t.id);
            t.action.run();
          }}
        >
          {t.action.label}
        </button>
      )}
    </div>,
    document.body,
  );
}
