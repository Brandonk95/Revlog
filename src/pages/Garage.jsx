import { useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import CountUp from '../components/CountUp.jsx';
import DoneButton from '../components/DoneButton.jsx';
import MachinePhoto from '../components/MachinePhoto.jsx';
import EntriesTable, { entryTitle } from '../components/EntriesTable.jsx';
import Icon from '../components/Icon.jsx';
import { ProgressBar, Stat, StatusPill } from '../components/ui.jsx';
import { fmtMoney, fmtReading, fmtShortDate } from '../lib/format.js';
import { isActive, machineSchedules, nextForMachine } from '../lib/status.js';
import { needsSetup } from '../lib/setup.js';
import { useAuth, useData } from '../lib/store.jsx';
import { InstallBanner } from '../components/InstallApp.jsx';

export default function Garage() {
  const { machines: allMachines, schedules, entries, upgrades, loadSample } = useData();
  // Sold and archived machines get their own list; everything else is about machines in use.
  const machines = useMemo(() => allMachines.filter(isActive), [allMachines]);
  const retired = useMemo(
    () => allMachines.filter((m) => !isActive(m)).sort((a, b) => (b.retired_date || '').localeCompare(a.retired_date || '')),
    [allMachines],
  );
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [loadingSample, setLoadingSample] = useState(false);

  const cards = useMemo(
    () => machines.map((m) => ({ machine: m, next: nextForMachine(m, schedules) })),
    [machines, schedules],
  );

  // Every schedule across the garage, most urgent first.
  const comingUp = useMemo(
    () =>
      machines
        .flatMap((m) => machineSchedules(m, schedules).map((s) => ({ ...s, machine: m })))
        .sort((a, b) => b.urgency - a.urgency)
        .slice(0, 6),
    [machines, schedules],
  );

  const overdue = cards.filter((c) => c.next?.status === 'over').length;
  const soon = cards.filter((c) => c.next?.status === 'soon').length;
  const year = new Date().getFullYear();
  const spent =
    entries.filter((e) => e.date?.startsWith(String(year))).reduce((sum, e) => sum + (Number(e.cost) || 0), 0) +
    upgrades
      .filter((u) => u.status === 'installed' && !u.entry && u.installed_date?.startsWith(String(year)))
      .reduce((sum, u) => sum + (Number(u.cost) || 0), 0);

  const sorted = [...entries].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const q = query.trim().toLowerCase();
  const search = q
    ? {
        machines: allMachines.filter((m) => `${m.name} ${m.kind} ${m.engine}`.toLowerCase().includes(q)),
        entries: sorted.filter((e) => `${entryTitle(e)} ${e.notes} ${(e.receipts || []).map((r) => r.name).join(' ')}`.toLowerCase().includes(q)),
        parts: upgrades.filter((u) => `${u.part} ${u.brand} ${u.category}`.toLowerCase().includes(q)),
      }
    : null;
  const visibleCards = search ? cards.filter((c) => search.machines.includes(c.machine) || q.length === 0) : cards;
  const visibleRetired = search ? retired.filter((m) => search.machines.includes(m)) : retired;

  const summary = [
    `${machines.length} ${machines.length === 1 ? 'machine' : 'machines'}`,
    overdue ? `${overdue} overdue` : null,
    soon ? `${soon} due soon` : null,
    retired.length ? `${retired.length} sold or archived` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  // Brand-new account, nothing added yet: start the guided setup.
  if (needsSetup(user, allMachines)) return <Navigate to="/welcome" replace />;

  return (
    <div className="page">
      <InstallBanner />
      <header className="page-head">
        <div className="titles">
          <h1>Garage</h1>
          <p>{summary}</p>
        </div>
        <div className="actions">
          <label className="search">
            <Icon name="search" size={16} stroke="var(--text-faint)" />
            <span className="sr-only">Search</span>
            <input
              type="search"
              placeholder="Search parts, entries, receipts"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <Link className="btn" to="/machines/new">
            Add machine
          </Link>
          <Link className="btn primary" to="/log/new">
            <Icon name="plus" size={16} width={2.5} />
            Log entry
          </Link>
        </div>
      </header>

      {allMachines.length === 0 && (
        <section className="panel" style={{ alignItems: 'flex-start' }}>
          <h2>Welcome to your garage</h2>
          <p className="muted" style={{ margin: 0, maxWidth: 560 }}>
            Add your first machine: anything with an engine. Each one tracks miles, km or engine hours, and service
            intervals work as “every X units or Y months, whichever comes first”. Want to look around first? Load the
            sample garage and clear it from Settings when you’re done.
          </p>
          <div className="actions">
            <Link className="btn primary setup-cta" to="/welcome">
              <Icon name="sparkle" size={16} />
              Guided setup
            </Link>
            <Link className="btn" to="/machines/new">
              Add a machine
            </Link>
            <button
              type="button"
              className="btn"
              disabled={loadingSample}
              onClick={async () => {
                setLoadingSample(true);
                await loadSample();
                setLoadingSample(false);
              }}
            >
              {loadingSample ? 'Loading sample…' : 'Load sample garage'}
            </button>
          </div>
        </section>
      )}

      {!search && machines.length > 0 && (
        <section className="stats" aria-label="Summary">
          <Stat label="Overdue" tone={overdue ? 'over' : undefined}>
            {overdue}
          </Stat>
          <Stat label="Due soon" tone={soon ? 'accent' : undefined}>
            {soon}
          </Stat>
          <Stat label={`Spent in ${year}`}>{fmtMoney(spent, true)}</Stat>
          <Stat label="Entries logged">{entries.length}</Stat>
        </section>
      )}

      <section className="machines" aria-label="Machines">
        {visibleCards.map(({ machine: m, next }) => (
          <Link key={m.id} to={`/machines/${m.id}`} className={`machine-card${m.photo ? ' has-photo' : ''}`}>
            {m.photo && <MachinePhoto machine={m} thumb="800x400" className="banner" />}
            <div className="top">
              <div className="ident">
                <span className="kind">{m.kind}</span>
                <span className="name">{m.name}</span>
                <span className="engine">{m.engine}</span>
              </div>
              <StatusPill status={next?.status} />
            </div>
            <div className="meter">
              <span className="num">
                <CountUp value={fmtReading(m.current_reading, m.meter_unit)} duration={1100} />
              </span>
              <span className="unit">{m.meter_unit}</span>
            </div>
            <div className="next">
              {next ? (
                <>
                  <div className="line">
                    <span>Next: {next.schedule.task}</span>
                    <span className={`num t-${next.status}`}>{next.whenShort}</span>
                  </div>
                  <ProgressBar pct={next.pct} status={next.status} />
                </>
              ) : (
                <div className="line">
                  <span className="faint">No service schedule yet. Log a service to start one.</span>
                </div>
              )}
            </div>
          </Link>
        ))}
        {!search && (
          <Link to="/machines/new" className="add-card">
            <Icon name="plus" size={28} stroke="var(--text-faint)" />
            <b>Add a machine</b>
            <small>Car, bike, boat, mower, snowblower, golf cart, generator. Track by miles, km or engine hours.</small>
          </Link>
        )}
      </section>

      {visibleRetired.length > 0 && (
        <details className="panel retired-list" open={!!search}>
          <summary>
            <h2>Sold &amp; archived</h2>
            <span className="num faint">{visibleRetired.length}</span>
            <Icon name="chevronDown" size={18} stroke="var(--text-faint)" />
          </summary>
          {visibleRetired.map((m) => (
            <Link key={m.id} to={`/machines/${m.id}`} className="list-row">
              <MachinePhoto machine={m} thumb="160x160" className="rl-thumb" iconSize={18} />
              <div className="body">
                <b style={{ color: 'var(--text)' }}>{m.name}</b>
                <small>
                  {m.retired === 'sold' ? 'Sold' : 'Archived'} {fmtShortDate(m.retired_date)}
                  {m.retired === 'sold' && m.sale_price ? ` · ${fmtMoney(m.sale_price, true)}` : ''}
                  {` · ${fmtReading(m.current_reading, m.meter_unit)} ${m.meter_unit}`}
                </small>
              </div>
              <span className={`stamp mini ${m.retired}`}>{m.retired === 'sold' ? 'Sold' : 'Archived'}</span>
            </Link>
          ))}
        </details>
      )}
      {search ? (
        <div className="row-wrap">
          <section className="panel" style={{ flex: '2 1 560px' }}>
            <h2>
              Entries matching “{query.trim()}” <span className="num faint">({search.entries.length})</span>
            </h2>
            <EntriesTable entries={search.entries.slice(0, 50)} machines={machines} expanded />
          </section>
          <section className="panel" style={{ flex: '1 1 300px' }}>
            <h2>
              Parts <span className="num faint">({search.parts.length})</span>
            </h2>
            {search.parts.length === 0 && <div className="empty">No parts match.</div>}
            {search.parts.map((u) => {
              const m = machines.find((x) => x.id === u.machine);
              return (
                <Link key={u.id} to={`/machines/${u.machine}/upgrades`} className="list-row">
                  <div className="body">
                    <b>{u.part}</b>
                    <small>
                      {m?.name} · {u.status === 'planned' ? 'Planned' : 'Installed'}
                    </small>
                  </div>
                  <span className="num muted">{fmtMoney(u.cost ?? u.est_cost, true)}</span>
                </Link>
              );
            })}
          </section>
        </div>
      ) : (
        <div className="row-wrap">
          <section className="panel" style={{ flex: '1 1 340px' }}>
            <div className="panel-head">
              <h2>Coming up</h2>
              <Link to="/schedules" style={{ fontSize: 13 }}>
                All schedules
              </Link>
            </div>
            {comingUp.length === 0 && <div className="empty">Nothing scheduled.</div>}
            {comingUp.map((d) => (
              <div key={d.schedule.id} className="list-row">
                <div className={`dot bg-${d.status}`} />
                <Link to={`/machines/${d.machine.id}/schedule`} className="body">
                  <b style={{ color: 'var(--text)' }}>{d.schedule.task}</b>
                  <small>{d.machine.name}</small>
                </Link>
                <span className={`num t-${d.status}`} style={{ fontSize: 13 }}>
                  {d.when}
                </span>
                <DoneButton schedule={d.schedule} machine={d.machine} compact />
              </div>
            ))}
          </section>

          <section className="panel" style={{ flex: '2 1 560px' }}>
            <div className="panel-head">
              <h2>Recent entries</h2>
              <Link to="/log" style={{ fontSize: 13 }}>
                View all
              </Link>
            </div>
            <EntriesTable entries={sorted.slice(0, 6)} machines={machines} />
          </section>
        </div>
      )}
    </div>
  );
}
