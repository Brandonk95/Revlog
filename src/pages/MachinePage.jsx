import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import EntriesTable from '../components/EntriesTable.jsx';
import DoneButton from '../components/DoneButton.jsx';
import ExportMenu from '../components/ExportMenu.jsx';
import Icon from '../components/Icon.jsx';
import MachinePhoto from '../components/MachinePhoto.jsx';
import { RetireDialog, RetiredBanner } from '../components/Retire.jsx';
import NumInput from '../components/NumInput.jsx';
import { AttachReceipt } from '../components/Receipts.jsx';
import { confirmDelete, Dialog, ProgressBar, StatusPill, useToast } from '../components/ui.jsx';
import { exportBuildSheetPdf, exportEntriesCsv, exportPartsCsv, exportServiceHistoryPdf } from '../lib/export.js';
import { fmtReading, fmtReadingUnit, fmtShortDate, parseNum, todayISO, UNITS } from '../lib/format.js';
import { machineSchedules } from '../lib/status.js';
import { useData, useMachine } from '../lib/store.jsx';
import NotFound from './NotFound.jsx';
import UploadReceipt from '../components/UploadReceipt.jsx';
import { ReceiptGrid, receiptsFor } from './ReceiptsPage.jsx';

export default function MachinePage() {
  const { id } = useParams();
  const machine = useMachine(id);
  const data = useData();
  const location = useLocation();
  const navigate = useNavigate();
  const [toast, showToast] = useToast();
  const [retiring, setRetiring] = useState(false);

  // Show the "saved" message passed from the quick logger, then clear it.
  useEffect(() => {
    if (location.state?.toast) {
      showToast(location.state.toast);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location, navigate, showToast]);

  if (!machine) return <NotFound what="machine" />;

  const subtitle = [machine.trim ? `${machine.name} ${machine.trim}` : machine.name, machine.engine]
    .filter(Boolean)
    .join(' · ');
  const onUpgrades = location.pathname.endsWith('/upgrades');

  return (
    <div className="page wide">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <nav aria-label="Breadcrumb" className="crumbs no-print">
          <Link to="/">Garage</Link>
          <span aria-hidden="true">/</span>
          <span>{machine.name}</span>
        </nav>
        <div className="page-head">
          <div className="head-ident">
            {machine.photo && <MachinePhoto machine={machine} thumb="800x400" className="head-thumb" />}
            <div className="titles">
              <h1>{onUpgrades ? 'Build sheet' : machine.name}</h1>
              <p>
                {subtitle} · <span className="num">{fmtReadingUnit(machine.current_reading, machine.meter_unit)}</span>
              </p>
            </div>
          </div>
          <div className="actions no-print">
            <Link className="btn" to={`/machines/${machine.id}/edit`}>
              Edit machine
            </Link>
            <ExportMenu
              items={[
                { label: 'Service history (PDF)', hint: 'Intervals and every log entry', run: () => exportServiceHistoryPdf(machine, data) },
                { label: 'Build sheet (PDF)', hint: 'Installed and planned parts', run: () => exportBuildSheetPdf(machine, data) },
                { label: 'Print service history', hint: 'Straight to your printer', run: () => exportServiceHistoryPdf(machine, data, { print: true }) },
                { label: 'Print build sheet', hint: 'Straight to your printer', run: () => exportBuildSheetPdf(machine, data, { print: true }) },
                { label: 'Entries (CSV)', hint: 'For a spreadsheet', run: () => exportEntriesCsv(data.entries.filter((e) => e.machine === machine.id), data.machines, machine.name) },
                { label: 'Parts (CSV)', hint: 'Installed and planned', run: () => exportPartsCsv(data.upgrades.filter((u) => u.machine === machine.id), data.machines, machine.name) },
              ]}
            />
            {!machine.retired && (
              <>
                <button type="button" className="btn" onClick={() => setRetiring(true)}>
                  Sold or archive
                </button>
                <Link className="btn primary" to={`/log/new?machine=${machine.id}${onUpgrades ? '&type=Upgrade' : ''}`}>
                  <Icon name="plus" size={16} width={2.5} />
                  {onUpgrades ? 'Add upgrade' : 'Log entry'}
                </Link>
              </>
            )}
          </div>
        </div>
        {machine.retired && <RetiredBanner machine={machine} />}
        <div role="tablist" aria-label="Machine sections" className="tabs">
          {[
            ['log', 'Service log'],
            ['upgrades', 'Upgrades'],
            ['schedule', 'Schedule'],
            ['receipts', 'Receipts'],
          ].map(([path, label]) => (
            <NavLink key={path} to={path} role="tab">
              {label}
            </NavLink>
          ))}
        </div>
      </div>
      <Outlet context={{ machine, showToast }} />
      {toast}
      {retiring && <RetireDialog machine={machine} onClose={() => setRetiring(false)} />}
    </div>
  );
}

export function MachineEntries() {
  const { machine } = useOutletContext();
  const { entries, machines, deleteEntry, addReceiptsTo } = useData();
  const list = entries
    .filter((e) => e.machine === machine.id)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const total = list.reduce((s, e) => s + (Number(e.cost) || 0), 0);
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Service log</h2>
        <span className="faint" style={{ fontSize: 13 }}>
          <span className="num">{list.length}</span> entries ·{' '}
          <span className="num">${total.toLocaleString('en-US', { maximumFractionDigits: 0 })}</span> total
        </span>
      </div>
      <EntriesTable
        entries={list}
        machines={machines}
        showMachine={false}
        expanded
        onDelete={deleteEntry}
        onAddReceipt={(e) => (
          <AttachReceipt compact label="Receipt" onAdded={(saved) => addReceiptsTo('entries', e.id, saved)} />
        )}
      />
    </section>
  );
}

export function MachineSchedule() {
  const { machine } = useOutletContext();
  const { schedules, saveSchedule, deleteSchedule } = useData();
  const [editing, setEditing] = useState(null);
  const list = machineSchedules(machine, schedules);
  const unit = machine.meter_unit;

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Service schedule</h2>
        <button
          type="button"
          className="btn small"
          onClick={() =>
            setEditing({ machine: machine.id, task: '', interval_units: '', interval_months: '', last_done_reading: machine.current_reading, last_done_date: todayISO() })
          }
        >
          <Icon name="plus" size={14} /> Add interval
        </button>
      </div>
      <p className="faint" style={{ margin: 0, fontSize: 13 }}>
        Every interval is “every X {unit} or every Y months, whichever comes first”. Logging a service with the same job name resets it.
      </p>
      {list.length === 0 && <div className="empty">No intervals yet.</div>}
      <div className="table-wrap">
        {list.length > 0 && (
          <table className="data stack">
            <thead>
              <tr>
                <th>Task</th>
                <th>Every</th>
                <th className="r">Last done</th>
                <th style={{ width: '22%' }}>Progress</th>
                <th className="r">Due</th>
                <th className="r">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.schedule.id}>
                  <td className="c-main">
                    <div style={{ fontWeight: 500 }}>{s.schedule.task}</div>
                    <div style={{ marginTop: 6 }}>
                      <StatusPill status={s.status} />
                    </div>
                  </td>
                  <td className="num nowrap c-meta">
                    {[s.schedule.interval_units ? `${Number(s.schedule.interval_units).toLocaleString('en-US')} ${unit}` : null, s.schedule.interval_months ? `${s.schedule.interval_months} mo` : null]
                      .filter(Boolean)
                      .join(' / ')}
                  </td>
                  <td className="r num nowrap c-meta">
                    {fmtReadingUnit(s.schedule.last_done_reading, unit)}
                    <div className="sub">{fmtShortDate(s.schedule.last_done_date)}</div>
                  </td>
                  <td className="c-meta c-grow" style={{ flexBasis: '100%' }}>
                    <ProgressBar pct={s.pct} status={s.status} />
                  </td>
                  <td className={`r num nowrap c-aside t-${s.status}`}>{s.when}</td>
                  <td className="r nowrap c-full">
                    <DoneButton schedule={s.schedule} machine={machine} />
                    <button type="button" className="link-btn" style={{ marginLeft: 14 }} onClick={() => setEditing(s.schedule)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className="link-btn"
                      style={{ marginLeft: 12, color: 'var(--danger)' }}
                      onClick={() => confirmDelete(`the ${s.schedule.task} interval`) && deleteSchedule(s.schedule.id)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {editing && (
        <ScheduleDialog
          schedule={editing}
          unit={unit}
          onClose={() => setEditing(null)}
          onSave={(s) => {
            saveSchedule(s);
            setEditing(null);
          }}
        />
      )}
    </section>
  );
}

function ScheduleDialog({ schedule, unit, onClose, onSave }) {
  const [f, setF] = useState({
    ...schedule,
    interval_units: schedule.interval_units != null ? fmtReading(schedule.interval_units, unit) : '',
    interval_months: schedule.interval_months ?? '',
    last_done_reading: schedule.last_done_reading != null ? fmtReading(schedule.last_done_reading, unit) : '',
  });
  const [error, setError] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit(e) {
    e.preventDefault();
    const units = parseNum(f.interval_units);
    const months = parseNum(f.interval_months);
    if (!f.task.trim()) return setError('Name the task.');
    if (!units && !months) return setError(`Set ${unit}, months, or both.`);
    onSave({
      ...f,
      task: f.task.trim(),
      interval_units: units || null,
      interval_months: months || null,
      last_done_reading: parseNum(f.last_done_reading) ?? 0,
    });
  }
  return (
    <Dialog title={schedule.id ? 'Edit interval' : 'Add interval'} onClose={onClose}>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <label className="field">
          <span>Task</span>
          <input autoFocus value={f.task} onChange={set('task')} placeholder="e.g. Oil & filter" />
        </label>
        <div className="grid-2">
          <label className="field">
            <span>Every ({unit})</span>
            <NumInput decimals={UNITS[unit].decimals} value={f.interval_units} onChange={(v) => setF({ ...f, interval_units: v })} placeholder="—" />
          </label>
          <label className="field">
            <span>Or every (months)</span>
            <NumInput decimals={0} value={f.interval_months} onChange={(v) => setF({ ...f, interval_months: v })} placeholder="—" />
          </label>
        </div>
        <div className="grid-2">
          <label className="field">
            <span>Last done at ({unit})</span>
            <NumInput decimals={UNITS[unit].decimals} value={f.last_done_reading} onChange={(v) => setF({ ...f, last_done_reading: v })} />
          </label>
          <label className="field">
            <span>Last done on</span>
            <input type="date" value={f.last_done_date || ''} onChange={set('last_done_date')} />
          </label>
        </div>
        {error && <div className="form-error">{error}</div>}
        <div className="actions" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn primary">
            Save
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function MachineReceipts() {
  const { machine } = useOutletContext();
  const data = useData();
  const items = receiptsFor(data, machine.id);
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>
          Receipts <span className="faint num" style={{ fontSize: 13, fontWeight: 400 }}>{items.length}</span>
        </h2>
        {!machine.retired && <UploadReceipt machineId={machine.id} />}
      </div>
      <ReceiptGrid items={items} showMachine={false} />
    </section>
  );
}
