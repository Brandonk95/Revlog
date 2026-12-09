import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EntryDialog } from './EditDialogs.jsx';
import { fmtMoney, fmtReadingUnit, fmtShortDate } from '../lib/format.js';
import { ReceiptChips } from './Receipts.jsx';
import { confirmDelete } from './ui.jsx';

export function entryTitle(e) {
  if (e.type === 'Fuel') {
    const vol = e.gallons ? `${e.gallons} gal` : 'Fuel';
    return e.price_per ? `${vol} @ $${e.price_per}` : vol;
  }
  if (e.items?.length) return e.items.join(', ');
  return (e.notes || '').split('\n')[0] || e.type;
}

/**
 * Entries table used on the garage, the service log and each machine.
 * showMachine: include the machine name under each entry.
 * onDelete: show a delete control per row.
 * expanded: show notes + receipts under each entry.
 */
export default function EntriesTable({ entries, machines, showMachine = true, onDelete, onAddReceipt, expanded }) {
  const [editing, setEditing] = useState(null);
  const byId = Object.fromEntries(machines.map((m) => [m.id, m]));
  if (!entries.length) return <div className="empty">No entries yet.</div>;
  return (
    <div className="table-wrap">
      <table className="data stack">
        <thead>
          <tr>
            <th>Date</th>
            <th>Entry</th>
            <th>Type</th>
            <th className="r">Reading</th>
            <th className="r">Cost</th>
            {onDelete && <th className="r"><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => {
            const m = byId[e.machine];
            return (
              <tr key={e.id}>
                <td className="date num c-meta">{fmtShortDate(e.date)}</td>
                <td className="c-main">
                  <div style={{ fontWeight: 500 }}>{entryTitle(e)}</div>
                  {showMachine && m && (
                    <div className="sub">
                      <Link to={`/machines/${m.id}`}>{m.name}</Link>
                    </div>
                  )}
                  {expanded && e.notes && e.items?.length > 0 && <div className="sub">{e.notes}</div>}
                  {expanded && e.receipts?.length > 0 && (
                    <div style={{ marginTop: 8 }}>
                      <ReceiptChips receipts={e.receipts} />
                    </div>
                  )}
                </td>
                <td className="c-meta">
                  <span className={`tag ${e.type}`}>{e.type}</span>
                </td>
                <td className="r num nowrap c-meta">{m ? fmtReadingUnit(e.reading, m.meter_unit) : e.reading}</td>
                <td className="r num c-aside">{e.type === 'Note' && !e.cost ? '—' : fmtMoney(e.cost)}</td>
                {onDelete && (
                  <td className="r nowrap c-full">
                    {onAddReceipt && onAddReceipt(e)}
                    <button type="button" className="link-btn" style={{ marginLeft: 12 }} onClick={() => setEditing(e)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className="link-btn"
                      style={{ marginLeft: 12, color: 'var(--danger)' }}
                      onClick={() => confirmDelete('this entry') && onDelete(e.id)}
                    >
                      Delete
                    </button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      {editing && <EntryDialog entry={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
