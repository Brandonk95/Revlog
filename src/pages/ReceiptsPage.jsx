import { useState } from 'react';
import { Link } from 'react-router-dom';
import { entryTitle } from '../components/EntriesTable.jsx';
import { ReceiptThumb, ReceiptViewer } from '../components/Receipts.jsx';
import { confirmDelete } from '../components/ui.jsx';
import UploadReceipt from '../components/UploadReceipt.jsx';
import { fmtMoney, fmtShortDate } from '../lib/format.js';
import { useData } from '../lib/store.jsx';

/** Flatten every receipt attached to entries and upgrades (optionally for one machine). */
export function receiptsFor({ entries, upgrades, machines }, machineId) {
  const byId = Object.fromEntries(machines.map((m) => [m.id, m]));
  const out = [];
  for (const e of entries) {
    if (machineId && e.machine !== machineId) continue;
    for (const r of e.receipts || []) {
      out.push({ receipt: r, collection: 'entries', recordId: e.id, machine: byId[e.machine], title: entryTitle(e), date: e.date, cost: e.cost });
    }
  }
  for (const u of upgrades) {
    if (machineId && u.machine !== machineId) continue;
    for (const r of u.receipts || []) {
      out.push({ receipt: r, collection: 'upgrades', recordId: u.id, machine: byId[u.machine], title: u.part, date: u.installed_date, cost: u.cost ?? u.est_cost });
    }
  }
  return out.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

export function ReceiptGrid({ items, showMachine = true }) {
  const { removeReceipt } = useData();
  const [open, setOpen] = useState(null);
  if (!items.length) {
    return (
      <div className="empty">
        No receipts yet. Upload one here, or attach photos and PDFs when you log an entry.
      </div>
    );
  }
  return (
    <>
      <div className="receipt-grid">
        {items.map((it) => (
          <div key={it.receipt.id} className="receipt-card">
            <button type="button" className="thumb" onClick={() => setOpen(it.receipt)} style={{ border: 0, cursor: 'pointer', width: '100%' }} aria-label={`Open ${it.receipt.name}`}>
              <ReceiptThumb receipt={it.receipt} />
            </button>
            <div className="meta">
              <b title={it.title}>{it.title}</b>
              {showMachine && it.machine && (
                <Link to={`/machines/${it.machine.id}/receipts`} className="faint">
                  {it.machine.name}
                </Link>
              )}
              <span className="faint">
                <span className="num">{fmtShortDate(it.date)}</span>
                {it.cost != null && (
                  <>
                    {' · '}
                    <span className="num">{fmtMoney(it.cost)}</span>
                  </>
                )}
              </span>
              <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="faint">{it.receipt.type === 'application/pdf' ? 'PDF' : 'Photo'}</span>
                <button
                  type="button"
                  className="link-btn"
                  style={{ color: 'var(--danger)', fontSize: 12, minHeight: 32 }}
                  onClick={() => confirmDelete('this receipt') && removeReceipt(it.collection, it.recordId, it.receipt.id)}
                >
                  Delete
                </button>
              </span>
            </div>
          </div>
        ))}
      </div>
      {open && <ReceiptViewer receipt={open} onClose={() => setOpen(null)} />}
    </>
  );
}

export default function ReceiptsPage() {
  const data = useData();
  const items = receiptsFor(data);
  return (
    <div className="page">
      <header className="page-head">
        <div className="titles">
          <h1>Receipts</h1>
          <p>
            <span className="num">{items.length}</span> {items.length === 1 ? 'file' : 'files'}
          </p>
        </div>
        <div className="actions">
          <UploadReceipt />
        </div>
      </header>
      <ReceiptGrid items={items} />
    </div>
  );
}
