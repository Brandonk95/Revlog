import { useState } from 'react';
import { exportServiceHistoryPdf } from '../lib/export.js';
import { fmtMoney, fmtReading, fmtShortDate, parseDate, parseNum, todayISO, UNITS } from '../lib/format.js';
import { useData } from '../lib/store.jsx';
import NumInput from './NumInput.jsx';
import { toast } from './Toaster.jsx';
import { Dialog } from './ui.jsx';

/** How long you had it and what it cost to run, for the sold/archived banner. */
export function ownership(machine, { entries, upgrades }) {
  const mine = entries.filter((e) => e.machine === machine.id);
  const spent =
    mine.reduce((s, e) => s + (Number(e.cost) || 0), 0) +
    upgrades
      .filter((u) => u.machine === machine.id && u.status === 'installed' && !u.entry)
      .reduce((s, u) => s + (Number(u.cost) || 0), 0);
  const firstEntry = mine.map((e) => e.date).filter(Boolean).sort()[0];
  const created = machine.created ? machine.created.slice(0, 10) : null;
  const since = [firstEntry, created].filter(Boolean).sort()[0] || null;
  const end = parseDate(machine.retired_date) || new Date();
  const start = parseDate(since);
  const months = start ? Math.max(0, (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth()) : null;
  return { spent, since, months };
}

export function fmtDuration(months) {
  if (months == null) return null;
  if (months < 1) return 'under a month';
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y ? `${y} yr${y > 1 ? 's' : ''}` : null, m ? `${m} mo` : null].filter(Boolean).join(' ');
}

export function RetireDialog({ machine, onClose }) {
  const data = useData();
  const { retireMachine } = data;
  const unit = machine.meter_unit;
  const [mode, setMode] = useState('sold');
  const [f, setF] = useState({
    date: todayISO(),
    reading: fmtReading(machine.current_reading, unit),
    price: '',
    note: '',
  });
  const [busy, setBusy] = useState(false);
  const [sold, setSold] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const ok = await retireMachine(machine.id, {
      retired: mode,
      retired_date: f.date || todayISO(),
      sale_price: mode === 'sold' ? parseNum(f.price) : null,
      retired_note: f.note.trim(),
      final_reading: parseNum(f.reading),
    });
    setBusy(false);
    if (!ok) return;
    if (mode === 'sold') setSold(true);
    else {
      toast(`${machine.name} archived`);
      onClose();
    }
  }

  if (sold) {
    return (
      <Dialog title="" onClose={onClose} className="retire-done">
        <div className="sold-celebrate">
          <span className="stamp big">Sold</span>
          <h2>{machine.name} has a new home.</h2>
          <p className="muted">
            Hand the buyer its full service history. It’s also on the machine page any time, along with everything you logged.
          </p>
          <div className="actions" style={{ justifyContent: 'center' }}>
            <button type="button" className="btn primary" onClick={() => exportServiceHistoryPdf(machine, data)}>
              Download history PDF
            </button>
            <button type="button" className="btn" onClick={() => exportServiceHistoryPdf(machine, data, { print: true })}>
              Print it
            </button>
            <button type="button" className="btn" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      </Dialog>
    );
  }

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Dialog title={`Retire ${machine.name}`} onClose={onClose}>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div role="group" aria-label="Sold or archived" className="segmented" style={{ '--n': 2 }}>
          <button type="button" aria-pressed={mode === 'sold'} onClick={() => setMode('sold')}>
            Sold it
          </button>
          <button type="button" aria-pressed={mode === 'archived'} onClick={() => setMode('archived')}>
            Archive it
          </button>
        </div>
        <p className="faint" style={{ margin: 0, fontSize: 13 }}>
          {mode === 'sold'
            ? 'It leaves your active garage but keeps every entry, part and receipt. You can download its history for the buyer.'
            : 'For machines in storage, scrapped, or just not in use. It leaves your active garage and stops reminders. Restore it any time.'}
        </p>
        <div className="grid-2">
          <label className="field">
            <span>{mode === 'sold' ? 'Date sold' : 'Date'}</span>
            <input type="date" value={f.date} onChange={set('date')} />
          </label>
          <label className="field">
            <span>
              Final {UNITS[unit].meter.toLowerCase()} ({unit})
            </span>
            <NumInput decimals={UNITS[unit].decimals} value={f.reading} onChange={(v) => setF({ ...f, reading: v })} />
          </label>
        </div>
        {mode === 'sold' && (
          <label className="field">
            <span>Sale price (optional)</span>
            <NumInput value={f.price} onChange={(v) => setF({ ...f, price: v })} placeholder="$0" />
          </label>
        )}
        <label className="field">
          <span>Note (optional)</span>
          <input value={f.note} onChange={set('note')} placeholder={mode === 'sold' ? 'e.g. Sold to a neighbor, private sale' : 'e.g. Stored for the winter'} />
        </label>
        <div className="actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn primary" disabled={busy}>
            {busy ? 'Saving…' : mode === 'sold' ? 'Mark as sold' : 'Archive'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/** Shown at the top of a sold or archived machine's page. */
export function RetiredBanner({ machine }) {
  const data = useData();
  const [busy, setBusy] = useState(false);
  const { spent, months } = ownership(machine, data);
  const isSold = machine.retired === 'sold';
  const facts = [
    `${isSold ? 'Sold' : 'Archived'} ${fmtShortDate(machine.retired_date)}`,
    isSold && machine.sale_price ? `for ${fmtMoney(machine.sale_price, true)}` : null,
  ]
    .filter(Boolean)
    .join(' ');
  const tenure = fmtDuration(months);
  return (
    <section className={`retired-banner ${machine.retired}`}>
      <span className="stamp">{isSold ? 'Sold' : 'Archived'}</span>
      <div className="rb-text">
        <b>{facts}</b>
        <small>
          {[tenure ? `${tenure} with you` : null, `${fmtMoney(spent, true)} spent on it`, machine.retired_note || null].filter(Boolean).join(' · ')}
        </small>
      </div>
      <div className="actions no-print">
        {isSold && (
          <button type="button" className="btn small" onClick={() => exportServiceHistoryPdf(machine, data)}>
            History PDF
          </button>
        )}
        {isSold && (
          <button type="button" className="btn small" onClick={() => exportServiceHistoryPdf(machine, data, { print: true })}>
            Print
          </button>
        )}
        <button
          type="button"
          className="btn small"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            if (await data.restoreMachine(machine.id)) toast(`${machine.name} is back in your garage`);
            setBusy(false);
          }}
        >
          Restore
        </button>
      </div>
    </section>
  );
}
