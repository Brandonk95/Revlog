import { useEffect, useState } from 'react';
import { prepareReceipts, receiptUrl } from '../lib/files.js';
import { fmtBytes } from '../lib/format.js';
import Icon from './Icon.jsx';
import { Dialog } from './ui.jsx';

/**
 * URL to show a receipt: an object URL for a pending (not yet uploaded) file,
 * or a token-signed PocketBase URL for a saved one.
 */
export function useReceiptUrl(receipt, { thumb } = {}) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let alive = true;
    let objectUrl = null;
    if (receipt.file) {
      objectUrl = URL.createObjectURL(receipt.file);
      setUrl(objectUrl);
    } else {
      receiptUrl(receipt, { thumb })
        .then((u) => alive && setUrl(u))
        .catch(() => alive && setUrl(null));
    }
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [receipt, thumb]);
  return url;
}

export function ReceiptViewer({ receipt, onClose }) {
  const url = useReceiptUrl(receipt);
  const isImage = receipt.type?.startsWith('image/');
  async function download() {
    const href = receipt.file ? url : await receiptUrl(receipt, { download: true });
    const a = document.createElement('a');
    a.href = href;
    a.download = receipt.name;
    a.click();
  }
  return (
    <Dialog title={receipt.name} onClose={onClose} className="viewer">
      {!url && <div className="empty">Loading…</div>}
      {url && isImage && <img src={url} alt={`Receipt ${receipt.name}`} />}
      {url && !isImage && <iframe src={url} title={receipt.name} />}
      {url && (
        <div className="actions">
          <button type="button" className="btn" onClick={download}>
            Download
          </button>
        </div>
      )}
    </Dialog>
  );
}

export function ReceiptThumb({ receipt }) {
  const isImage = receipt.type?.startsWith('image/') && receipt.type !== 'image/heic' && receipt.type !== 'image/heif';
  const url = useReceiptUrl(receipt, { thumb: '400x300' });
  if (url && isImage) return <img src={url} alt="" loading="lazy" />;
  return <Icon name={receipt.type === 'application/pdf' ? 'file' : 'receipt'} size={32} stroke="var(--text-faint)" />;
}

/** Row of receipt chips with open + optional remove. */
export function ReceiptChips({ receipts = [], onRemove }) {
  const [open, setOpen] = useState(null);
  if (!receipts.length) return null;
  return (
    <>
      <div className="receipts">
        {receipts.map((r) => (
          <span className="receipt-chip" key={r.id}>
            <button type="button" className="open" onClick={() => setOpen(r)} title={`Open ${r.name}`}>
              <Icon name={r.type?.startsWith('image/') ? 'receipt' : 'file'} size={14} />
              <span className="name">{r.name}</span>
              {r.size != null && <span className="num faint">{fmtBytes(r.size)}</span>}
            </button>
            {onRemove && (
              <button type="button" className="x" onClick={() => onRemove(r)} aria-label={`Remove ${r.name}`}>
                ✕
              </button>
            )}
          </span>
        ))}
      </div>
      {open && <ReceiptViewer receipt={open} onClose={() => setOpen(null)} />}
    </>
  );
}

/**
 * "Attach receipt" picker. Calls onAdded with pending receipts ({ file, ... });
 * the caller uploads them (with the new entry, or onto an existing record).
 */
export function AttachReceipt({ onAdded, label = 'Attach receipt', compact }) {
  const [busy, setBusy] = useState(false);
  async function onChange(e) {
    const files = [...e.target.files];
    e.target.value = '';
    if (!files.length) return;
    setBusy(true);
    try {
      await onAdded(await prepareReceipts(files));
    } finally {
      setBusy(false);
    }
  }
  const input = (
    <input
      type="file"
      accept="image/*,application/pdf"
      multiple
      onChange={onChange}
      aria-label={label}
      disabled={busy}
      style={compact ? { position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' } : undefined}
    />
  );
  if (compact) {
    return (
      <label className="btn small" style={{ position: 'relative' }}>
        <Icon name="receipt" size={14} />
        {busy ? 'Uploading…' : label}
        {input}
      </label>
    );
  }
  return (
    <label className="attach">
      <Icon name="receipt" size={20} />
      <span>{busy ? 'Preparing…' : label}</span>
      {input}
    </label>
  );
}
