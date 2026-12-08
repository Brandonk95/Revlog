// Quick logger: phone-first form for Service / Upgrade / Fuel / Note.
// Query params: ?machine=<id>&type=Upgrade&upgrade=<planned upgrade id>

import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import MachinePhoto from '../components/MachinePhoto.jsx';
import NumInput, { formatTyping } from '../components/NumInput.jsx';
import { AttachReceipt, ReceiptChips } from '../components/Receipts.jsx';
import { chipsFor, defaultInterval, ENTRY_TYPES, PRIORITIES, UPGRADE_CATEGORIES } from '../lib/defaults.js';
import { fmtReading, fmtReadingUnit, fmtShortDate, parseNum, todayISO, UNITS } from '../lib/format.js';
import { isActive, previewNextDue } from '../lib/status.js';
import { useData } from '../lib/store.jsx';

export default function LogEntry() {
  const { machines: allMachines, schedules, entries, upgrades, addEntry } = useData();
  // Only machines in use can be logged against; sold and archived ones are history.
  const machines = allMachines.filter(isActive);
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const planned = upgrades.find((u) => u.id === params.get('upgrade') && u.status === 'planned');
  const initialMachine =
    planned?.machine || (machines.some((m) => m.id === params.get('machine')) ? params.get('machine') : machines[0]?.id);
  const initialType = ENTRY_TYPES.includes(params.get('type')) ? params.get('type') : planned ? 'Upgrade' : 'Service';

  const [machineId, setMachineId] = useState(initialMachine || '');
  const machine = machines.find((m) => m.id === machineId);
  const unit = machine?.meter_unit || 'mi';

  const [type, setType] = useState(initialType);
  const [reading, setReading] = useState(machine ? fmtReading(machine.current_reading, unit) : '');
  const [date, setDate] = useState(todayISO());
  const [picked, setPicked] = useState([]);
  const [customOpen, setCustomOpen] = useState(false);
  const [custom, setCustom] = useState('');
  const [extraChips, setExtraChips] = useState([]);
  const [cost, setCost] = useState(planned?.est_cost != null ? formatTyping(String(planned.est_cost)) : '');
  const [costTouched, setCostTouched] = useState(false);
  const [gallons, setGallons] = useState('');
  const [pricePer, setPricePer] = useState('');
  const [notes, setNotes] = useState('');
  const [receipts, setReceipts] = useState([]);
  const [part, setPart] = useState(planned?.part || '');
  const [brand, setBrand] = useState(planned?.brand || '');
  const [category, setCategory] = useState(planned?.category || UPGRADE_CATEGORIES[0]);
  const [installed, setInstalled] = useState(true);
  const [priority, setPriority] = useState('Medium');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function pickMachine(id) {
    setMachineId(id);
    const m = machines.find((x) => x.id === id);
    setReading(m ? fmtReading(m.current_reading, m.meter_unit) : '');
    setPicked([]);
    setExtraChips([]);
  }

  // Chips: common jobs for this meter type + any tasks this machine already has a schedule for.
  const chips = useMemo(() => {
    const own = schedules.filter((s) => s.machine === machineId).map((s) => s.task);
    return [...new Set([...chipsFor(unit), ...own, ...extraChips])];
  }, [schedules, machineId, unit, extraChips]);

  function toggle(label) {
    setPicked((p) => (p.includes(label) ? p.filter((x) => x !== label) : [...p, label]));
  }

  function addCustom(e) {
    e.preventDefault();
    const label = custom.trim();
    if (!label) return;
    if (!chips.includes(label)) setExtraChips((c) => [...c, label]);
    if (!picked.includes(label)) setPicked((p) => [...p, label]);
    setCustom('');
    setCustomOpen(false);
  }

  const lastEntry = useMemo(
    () => entries.filter((e) => e.machine === machineId).sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0],
    [entries, machineId],
  );

  const fuelTotal = (parseNum(gallons) || 0) * (parseNum(pricePer) || 0);
  const shownCost = type === 'Fuel' && !costTouched && fuelTotal ? formatTyping(fuelTotal.toFixed(2)) : cost;
  const readingNum = parseNum(reading);

  // "Next oil change set for 89,212 mi or Jun 2027."
  const previews =
    type === 'Service' && machine
      ? picked.map((task) => {
          const s =
            schedules.find((x) => x.machine === machineId && x.task.toLowerCase() === task.toLowerCase()) ||
            defaultInterval(task, unit);
          return { task, when: previewNextDue(s, readingNum ?? machine.current_reading, date, unit) };
        })
      : [];

  function removeReceipt(r) {
    setReceipts((list) => list.filter((x) => x.id !== r.id));
  }

  function cancel() {
    // Go back if we came from inside the app, otherwise to the garage.
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate('/');
  }

  async function save() {
    if (saving) return;
    setError('');
    if (!machine) return setError('Pick a machine first.');
    if (readingNum == null && !(type === 'Upgrade' && !installed)) return setError(`Enter the ${UNITS[unit].meter.toLowerCase()} reading.`);
    if (type === 'Service' && picked.length === 0 && !notes.trim()) return setError('Tick what was done, or add a note.');
    if (type === 'Upgrade' && !part.trim()) return setError('Name the part.');
    if (type === 'Note' && !notes.trim()) return setError('Write the note.');

    const costNum = parseNum(shownCost);
    setSaving(true);
    const ok = await addEntry({
      machine: machine.id,
      type,
      date,
      reading: readingNum,
      cost: costNum,
      items: type === 'Service' ? picked : type === 'Upgrade' ? [part.trim()] : type === 'Fuel' ? ['Fuel'] : [],
      notes: notes.trim(),
      receipts,
      gallons: parseNum(gallons),
      price_per: parseNum(pricePer),
      upgrade:
        type === 'Upgrade'
          ? { part: part.trim(), brand: brand.trim(), category, installed, priority, fromPlanned: planned?.id }
          : undefined,
    });
    setSaving(false);
    if (!ok) return; // the error is shown as a toast; keep the form so nothing is lost
    const msg =
      type === 'Upgrade' && !installed ? `Added ${part.trim()} to planned parts` : `${type} entry saved`;
    navigate(`/machines/${machine.id}/${type === 'Upgrade' ? 'upgrades' : 'log'}`, { state: { toast: msg }, replace: true });
  }

  if (!machines.length) {
    return (
      <div className="logger">
        <header>
          <Link to="/" className="icon-btn" aria-label="Back to garage">
            <Icon name="back" size={22} />
          </Link>
          <span className="title">New entry</span>
          <span style={{ width: 44 }} />
        </header>
        <div className="body">
          <div className="empty">
            Add a machine before logging entries.
            <div style={{ marginTop: 16 }}>
              <Link to="/machines/new" className="btn primary">
                Add machine
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const volUnit = unit === 'km' ? 'L' : 'gal';

  return (
    <div className="logger">
      <header>
        <button type="button" className="icon-btn" aria-label="Back" onClick={cancel}>
          <Icon name="back" size={22} />
        </button>
        <span className="title">{planned ? 'Install planned part' : 'New entry'}</span>
        <button type="button" className="link-btn" style={{ height: 44, padding: '0 6px', fontSize: 14, color: 'var(--text-muted)' }} onClick={cancel}>
          Cancel
        </button>
      </header>

      <div className="body">
        <label className="machine-pick">
          <div className="ico">
            <MachinePhoto machine={machine} thumb="160x160" />
          </div>
          <div className="txt">
            <b>{machine?.name}</b>
            <small>
              Last reading <span className="num">{fmtReadingUnit(machine?.current_reading, unit)}</span>
              {lastEntry ? ` · ${fmtShortDate(lastEntry.date)}` : ''}
            </small>
          </div>
          <Icon name="chevronDown" stroke="var(--text-faint)" />
          <span className="sr-only">Machine</span>
          <select value={machineId} onChange={(e) => pickMachine(e.target.value)} disabled={!!planned}>
            {machines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>

        <div role="group" aria-label="Entry type" className="segmented">
          {ENTRY_TYPES.map((t) => (
            <button key={t} type="button" aria-pressed={type === t} onClick={() => setType(t)} disabled={!!planned && t !== 'Upgrade'}>
              {t}
            </button>
          ))}
        </div>

        {!(type === 'Upgrade' && !installed) && (
          <div className="grid-2">
            <label className="field">
              <span>
                {UNITS[unit].meter} ({unit})
              </span>
              <NumInput
                className="num big"
                decimals={UNITS[unit].decimals}
                value={reading}
                onChange={setReading}
                onFocus={(e) => e.target.select()}
              />
            </label>
            <label className="field">
              <span>Date</span>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
          </div>
        )}
        {readingNum != null && machine && readingNum < machine.current_reading && !(type === 'Upgrade' && !installed) && (
          <div className="faint" style={{ fontSize: 12, marginTop: -8 }}>
            Lower than the current reading. Fine for back-logging an old entry.
          </div>
        )}

        {type === 'Service' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span className="section-label">What was done</span>
            <div className="chips">
              {chips.map((c) => (
                <button key={c} type="button" className="chip" aria-pressed={picked.includes(c)} onClick={() => toggle(c)}>
                  {c}
                </button>
              ))}
              {!customOpen && (
                <button type="button" className="chip" onClick={() => setCustomOpen(true)}>
                  + Custom
                </button>
              )}
            </div>
            {customOpen && (
              <form className="chip-input" onSubmit={addCustom}>
                <input autoFocus placeholder="e.g. Valve adjustment" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Custom job" />
                <button type="submit" className="btn small">
                  Add
                </button>
              </form>
            )}
          </div>
        )}

        {type === 'Upgrade' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label className="field">
              <span>Part</span>
              <input type="text" placeholder="e.g. Rock sliders" value={part} onChange={(e) => setPart(e.target.value)} />
            </label>
            <div className="grid-2">
              <label className="field">
                <span>Brand</span>
                <input type="text" placeholder="Brand" value={brand} onChange={(e) => setBrand(e.target.value)} />
              </label>
              <label className="field">
                <span>Category</span>
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                  {UPGRADE_CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>
            {!planned && (
              <label className="field check">
                <span style={{ fontSize: 14, color: 'var(--text)' }}>Already installed</span>
                <input type="checkbox" checked={installed} onChange={(e) => setInstalled(e.target.checked)} />
              </label>
            )}
            {!installed && (
              <label className="field">
                <span>Priority</span>
                <select value={priority} onChange={(e) => setPriority(e.target.value)}>
                  {PRIORITIES.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}

        {type === 'Fuel' && (
          <div className="grid-2">
            <label className="field">
              <span>{volUnit === 'L' ? 'Liters' : 'Gallons'}</span>
              <NumInput decimals={3} placeholder="0.000" value={gallons} onChange={setGallons} />
            </label>
            <label className="field">
              <span>Price / {volUnit}</span>
              <NumInput decimals={3} placeholder="$0.000" value={pricePer} onChange={setPricePer} />
            </label>
          </div>
        )}

        <div className="grid-2">
          <label className="field">
            <span>{type === 'Upgrade' && !installed ? 'Estimated cost' : 'Cost'}</span>
            <NumInput
              placeholder="$0.00"
              value={shownCost}
              onChange={(v) => {
                setCost(v);
                setCostTouched(true);
              }}
            />
          </label>
          <AttachReceipt onAdded={(saved) => setReceipts((r) => [...r, ...saved])} />
        </div>
        <ReceiptChips receipts={receipts} onRemove={removeReceipt} />

        <label className="field">
          <span>Notes</span>
          <textarea rows={2} placeholder="Brand, part number, anything worth remembering" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>

        {previews.length > 0 && (
          <div className="hint">
            <Icon name="clock" stroke="var(--accent)" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {previews.map((p) => (
                <span key={p.task}>
                  Next {p.task.toLowerCase()} set for <span className="num">{p.when}</span>.
                </span>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}
      </div>

      <footer>
        <button type="button" className="save-btn" onClick={save} disabled={saving}>
          {saving ? 'Saving…' : type === 'Upgrade' && !installed ? 'Add to planned' : 'Save entry'}
        </button>
      </footer>
    </div>
  );
}
