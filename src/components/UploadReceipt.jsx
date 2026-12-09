import { useMemo, useState } from 'react';
import { fmtMoney, fmtShortDate, parseNum, todayISO } from '../lib/format.js';
import { isActive } from '../lib/status.js';
import { useData } from '../lib/store.jsx';
import { toast } from './Toaster.jsx';
import { entryTitle } from './EntriesTable.jsx';
import NumInput from './NumInput.jsx';
import { AttachReceipt } from './Receipts.jsx';
import { Dialog } from './ui.jsx';

/**
 * "Upload receipt" for the receipts pages. Photos go through the cropper (via AttachReceipt),
 * then you pick where they live: a new note entry, or an existing entry / part.
 * machineId: lock to one machine (a machine's Receipts tab).
 */
export default function UploadReceipt({ machineId }) {
  const [pending, setPending] = useState(null);
  return (
    <>
      <AttachReceipt compact label="Upload receipt" buttonClass="btn primary" iconSize={16} onAdded={setPending} />
      {pending && <AttachTo receipts={pending} machineId={machineId} onClose={() => setPending(null)} />}
    </>
  );
}

function AttachTo({ receipts, machineId, onClose }) {
  const { machines, entries, upgrades, addEntry, addReceiptsTo } = useData();
  const choices = machines.filter((m) => isActive(m) || m.id === machineId);
  const [machine, setMachine] = useState(machineId || choices[0]?.id || '');
  const [target, setTarget] = useState('new'); // 'new' | 'entries:<id>' | 'upgrades:<id>'
  const [date, setDate] = useState(todayISO());
  const [cost, setCost] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const records = useMemo(() => {
    const list = [
      ...entries.filter((e) => e.machine === machine).map((e) => ({ key: `entries:${e.id}`, date: e.date, label: `${entryTitle(e)} · ${e.type}`, cost: e.cost })),
      ...upgrades.filter((u) => u.machine === machine).map((u) => ({ key: `upgrades:${u.id}`, date: u.installed_date, label: `${u.part} · ${u.status === 'planned' ? 'Planned part' : 'Part'}`, cost: u.cost ?? u.est_cost })),
    ];
    return list.sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 40);
  }, [entries, upgrades, machine]);

  const n = receipts.length;
  const what = n === 1 ? 'receipt' : `${n} receipts`;

  async function save() {
    if (saving || !machine) return;
    setSaving(true);
    let ok;
    if (target === 'new') {
      ok = await addEntry({
        machine, type: 'Note', date, cost: parseNum(cost) ?? 0, items: [],
        notes: note.trim() || `Receipt${n === 1 ? '' : 's'}`, receipts,
      });
    } else {
      const [collection, id] = target.split(':');
      ok = await addReceiptsTo(collection, id, receipts);
    }
    setSaving(false);
    if (ok) {
      toast(target === 'new' ? `Saved ${what} as a new note` : `Attached ${what}`);
      onClose();
    }
  }

  if (!choices.length) {
    return (
      <Dialog title="Add a machine first" onClose={onClose}>
        <p className="muted" style={{ margin: 0 }}>Receipts belong to a machine. Add one to your garage, then upload.</p>
        <div className="actions">
          <button type="button" className="btn" onClick={onClose}>OK</button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title={`Where does this ${n === 1 ? 'receipt' : 'batch'} go?`} onClose={onClose}>
      <p className="faint" style={{ margin: 0, fontSize: 13 }}>
        {n === 1 ? receipts[0].name : `${n} files`} ready to save.
      </p>
      {!machineId && (
        <label className="field">
          <span>Machine</span>
          <select
            value={machine}
            onChange={(e) => {
              setMachine(e.target.value);
              setTarget('new');
            }}
          >
            {choices.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </label>
      )}
      <label className="field">
        <span>Attach to</span>
        <select value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="new">A new note (just the receipt)</option>
          {records.length > 0 && (
            <optgroup label="Existing entries & parts">
              {records.map((r) => (
                <option key={r.key} value={r.key}>
                  {fmtShortDate(r.date)} · {r.label}{r.cost ? ` · ${fmtMoney(r.cost)}` : ''}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </label>
      {target === 'new' && (
        <>
          <div className="grid-2">
            <label className="field">
              <span>Date</span>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
            <label className="field">
              <span>Total ($)</span>
              <NumInput value={cost} onChange={setCost} inputMode="decimal" placeholder="0.00" />
            </label>
          </div>
          <label className="field">
            <span>What was it for? (optional)</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Brake pads from AutoZone" />
          </label>
        </>
      )}
      <div className="actions">
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button type="button" className="btn primary" onClick={save} disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </Dialog>
  );
}
