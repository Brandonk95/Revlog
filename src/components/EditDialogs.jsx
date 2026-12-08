// Edit dialogs for log entries and parts (installed or planned).
import { useMemo, useState } from 'react';
import { chipsFor, PRIORITIES, UPGRADE_CATEGORIES } from '../lib/defaults.js';
import { fmtReading, parseNum, UNITS } from '../lib/format.js';
import NumInput, { formatTyping } from './NumInput.jsx';
import { useData } from '../lib/store.jsx';
import { AttachReceipt, ReceiptChips } from './Receipts.jsx';
import { Dialog } from './ui.jsx';

/** Toggle chips for "what was done", plus a custom job box. */
export function ChipPicker({ machine, value, onChange }) {
  const { schedules } = useData();
  const [custom, setCustom] = useState('');
  const chips = useMemo(() => {
    const own = schedules.filter((s) => s.machine === machine.id).map((s) => s.task);
    return [...new Set([...chipsFor(machine.meter_unit), ...own, ...value])];
  }, [schedules, machine, value]);
  const toggle = (c) => onChange(value.includes(c) ? value.filter((x) => x !== c) : [...value, c]);
  function add() {
    const label = custom.trim();
    if (label && !value.includes(label)) onChange([...value, label]);
    setCustom('');
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <span className="section-label">What was done</span>
      <div className="chips">
        {chips.map((c) => (
          <button key={c} type="button" className="chip" aria-pressed={value.includes(c)} onClick={() => toggle(c)}>
            {c}
          </button>
        ))}
      </div>
      <div className="chip-input">
        <input
          placeholder="Add another job"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          aria-label="Custom job"
        />
        <button type="button" className="btn small" onClick={add}>
          Add
        </button>
      </div>
    </div>
  );
}

function Actions({ onClose, saving, label = 'Save changes' }) {
  return (
    <div className="actions" style={{ justifyContent: 'flex-end' }}>
      <button type="button" className="btn" onClick={onClose}>
        Cancel
      </button>
      <button type="submit" className="btn primary" disabled={saving}>
        {saving ? 'Saving…' : label}
      </button>
    </div>
  );
}

export function EntryDialog({ entry, onClose }) {
  const { machines, updateEntry } = useData();
  const machine = machines.find((m) => m.id === entry.machine);
  const unit = machine?.meter_unit || 'mi';
  const [f, setF] = useState({
    date: entry.date,
    reading: fmtReading(entry.reading, unit),
    cost: entry.cost ? formatTyping(String(entry.cost)) : '',
    items: entry.items || [],
    notes: entry.notes || '',
    gallons: entry.gallons != null ? formatTyping(String(entry.gallons), 3) : '',
    price_per: entry.price_per != null ? formatTyping(String(entry.price_per), 3) : '',
  });
  const [receipts, setReceipts] = useState(entry.receipts || []);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setVal = (k) => (v) => setF({ ...f, [k]: v });

  async function submit(e) {
    e.preventDefault();
    const reading = parseNum(f.reading);
    if (!f.date) return setError('Pick a date.');
    if (reading == null) return setError('Enter the reading.');
    if (entry.type === 'Service' && f.items.length === 0 && !f.notes.trim()) return setError('Tick what was done, or add a note.');
    const patch = { date: f.date, reading, cost: parseNum(f.cost) ?? 0, notes: f.notes.trim() };
    if (entry.type === 'Service') patch.items = f.items;
    if (entry.type === 'Fuel') {
      patch.gallons = parseNum(f.gallons) ?? 0;
      patch.price_per = parseNum(f.price_per) ?? 0;
    }
    setSaving(true);
    const ok = await updateEntry(entry.id, patch, receipts);
    setSaving(false);
    if (ok) onClose();
  }

  const vol = unit === 'km' ? 'L' : 'gal';
  return (
    <Dialog title={`Edit ${entry.type.toLowerCase()} entry`} onClose={onClose}>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="grid-2">
          <label className="field">
            <span>Reading ({unit})</span>
            <NumInput decimals={UNITS[unit].decimals} value={f.reading} onChange={setVal('reading')} />
          </label>
          <label className="field">
            <span>Date</span>
            <input type="date" value={f.date} onChange={set('date')} />
          </label>
        </div>
        {entry.type === 'Service' && machine && (
          <ChipPicker machine={machine} value={f.items} onChange={(items) => setF({ ...f, items })} />
        )}
        {entry.type === 'Upgrade' && (
          <p className="faint" style={{ margin: 0, fontSize: 13 }}>
            {entry.items?.[0]}. Change the part’s name, brand or category on the build sheet.
          </p>
        )}
        {entry.type === 'Fuel' && (
          <div className="grid-2">
            <label className="field">
              <span>{vol === 'L' ? 'Liters' : 'Gallons'}</span>
              <NumInput decimals={3} value={f.gallons} onChange={setVal('gallons')} />
            </label>
            <label className="field">
              <span>Price / {vol}</span>
              <NumInput decimals={3} value={f.price_per} onChange={setVal('price_per')} />
            </label>
          </div>
        )}
        <div className="grid-2">
          <label className="field">
            <span>Cost</span>
            <NumInput placeholder="$0.00" value={f.cost} onChange={setVal('cost')} />
          </label>
          <AttachReceipt onAdded={(added) => setReceipts((r) => [...r, ...added])} />
        </div>
        <ReceiptChips receipts={receipts} onRemove={(r) => setReceipts((list) => list.filter((x) => x.id !== r.id))} />
        <label className="field">
          <span>Notes</span>
          <textarea rows={2} value={f.notes} onChange={set('notes')} />
        </label>
        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}
        <Actions onClose={onClose} saving={saving} />
      </form>
    </Dialog>
  );
}

/** Add a planned part, or edit any part. `upgrade` is null to add a planned one. */
export function UpgradeDialog({ upgrade, machine, onClose }) {
  const { saveUpgrade } = useData();
  const installed = upgrade?.status === 'installed';
  const unit = machine.meter_unit;
  const [f, setF] = useState({
    part: upgrade?.part || '',
    brand: upgrade?.brand || '',
    category: upgrade?.category || UPGRADE_CATEGORIES[0],
    notes: upgrade?.notes || '',
    cost: upgrade?.cost != null ? formatTyping(String(upgrade.cost)) : '',
    est_cost: upgrade?.est_cost != null ? formatTyping(String(upgrade.est_cost)) : '',
    priority: upgrade?.priority || 'Medium',
    installed_reading: installed ? fmtReading(upgrade.installed_reading, unit) : '',
    installed_date: upgrade?.installed_date || '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setVal = (k) => (v) => setF({ ...f, [k]: v });

  async function submit(e) {
    e.preventDefault();
    if (!f.part.trim()) return setError('Name the part.');
    const base = { id: upgrade?.id, machine: machine.id, part: f.part.trim(), brand: f.brand.trim(), category: f.category, notes: f.notes.trim() };
    let rec;
    if (installed) {
      const reading = parseNum(f.installed_reading);
      if (reading == null) return setError('Enter the reading it went on at.');
      if (!f.installed_date) return setError('Pick the install date.');
      rec = { ...base, status: 'installed', installed_reading: reading, installed_date: f.installed_date, cost: parseNum(f.cost) ?? 0 };
    } else {
      rec = { ...base, status: 'planned', est_cost: parseNum(f.est_cost) ?? 0, priority: f.priority, installed_reading: null, installed_date: null, cost: null };
    }
    setSaving(true);
    const ok = await saveUpgrade(rec);
    setSaving(false);
    if (ok) onClose();
  }

  return (
    <Dialog title={upgrade ? `Edit ${installed ? 'installed part' : 'planned part'}` : 'Plan a part'} onClose={onClose}>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <label className="field">
          <span>Part</span>
          <input autoFocus value={f.part} onChange={set('part')} placeholder="e.g. Rock sliders" />
        </label>
        <div className="grid-2">
          <label className="field">
            <span>Brand</span>
            <input value={f.brand} onChange={set('brand')} placeholder="Optional" />
          </label>
          <label className="field">
            <span>Category</span>
            <select value={f.category} onChange={set('category')}>
              {[...new Set([...UPGRADE_CATEGORIES, f.category])].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
        {installed ? (
          <>
            <div className="grid-2">
              <label className="field">
                <span>Installed at ({unit})</span>
                <NumInput decimals={UNITS[unit].decimals} value={f.installed_reading} onChange={setVal('installed_reading')} />
              </label>
              <label className="field">
                <span>Installed on</span>
                <input type="date" value={f.installed_date} onChange={set('installed_date')} />
              </label>
            </div>
            <label className="field">
              <span>Cost</span>
              <NumInput placeholder="$0" value={f.cost} onChange={setVal('cost')} />
            </label>
            {upgrade?.entry && (
              <p className="faint" style={{ margin: 0, fontSize: 12 }}>
                The matching service-log entry is updated too.
              </p>
            )}
          </>
        ) : (
          <div className="grid-2">
            <label className="field">
              <span>Price estimate</span>
              <NumInput placeholder="$0" value={f.est_cost} onChange={setVal('est_cost')} />
            </label>
            <label className="field">
              <span>Priority</span>
              <select value={f.priority} onChange={set('priority')}>
                {PRIORITIES.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
          </div>
        )}
        <label className="field">
          <span>Notes</span>
          <textarea rows={2} value={f.notes} onChange={set('notes')} />
        </label>
        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}
        <Actions onClose={onClose} saving={saving} label={upgrade ? 'Save changes' : 'Add to plan'} />
      </form>
    </Dialog>
  );
}
