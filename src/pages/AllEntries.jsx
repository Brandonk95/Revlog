import { useState } from 'react';
import { Link } from 'react-router-dom';
import EntriesTable from '../components/EntriesTable.jsx';
import Icon from '../components/Icon.jsx';
import { ENTRY_TYPES } from '../lib/defaults.js';
import { exportEntriesCsv } from '../lib/export.js';
import { fmtMoney } from '../lib/format.js';
import { useData } from '../lib/store.jsx';

export default function AllEntries() {
  const { entries, machines, deleteEntry } = useData();
  const [machine, setMachine] = useState('');
  const [type, setType] = useState('');

  const list = entries
    .filter((e) => (!machine || e.machine === machine) && (!type || e.type === type))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const total = list.reduce((s, e) => s + (Number(e.cost) || 0), 0);

  return (
    <div className="page">
      <header className="page-head">
        <div className="titles">
          <h1>Service log</h1>
          <p>
            <span className="num">{list.length}</span> entries · <span className="num">{fmtMoney(total, true)}</span>
          </p>
        </div>
        <div className="actions">
          <label className="field" style={{ padding: '6px 12px', minWidth: 180 }}>
            <span>Machine</span>
            <select value={machine} onChange={(e) => setMachine(e.target.value)}>
              <option value="">All machines</option>
              {machines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                  {m.retired ? ` (${m.retired})` : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="field" style={{ padding: '6px 12px', minWidth: 120 }}>
            <span>Type</span>
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">All</option>
              {ENTRY_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn"
            disabled={list.length === 0}
            onClick={() => exportEntriesCsv(list, machines, machines.find((m) => m.id === machine)?.name || 'all')}
          >
            Export CSV
          </button>
          <Link className="btn primary" to={`/log/new${machine ? `?machine=${machine}` : ''}`}>
            <Icon name="plus" size={16} width={2.5} />
            Log entry
          </Link>
        </div>
      </header>
      <section className="panel">
        <EntriesTable entries={list} machines={machines} expanded onDelete={deleteEntry} />
      </section>
    </div>
  );
}
