import { Link, Navigate } from 'react-router-dom';
import { fmtMoney } from '../lib/format.js';
import { useData } from '../lib/store.jsx';

/** Upgrades nav item: list each machine's build sheet (or jump straight there if only one). */
export default function UpgradesIndex() {
  const { machines, upgrades } = useData();
  if (machines.length === 1) return <Navigate to={`/machines/${machines[0].id}/upgrades`} replace />;

  return (
    <div className="page">
      <header className="page-head">
        <div className="titles">
          <h1>Upgrades</h1>
          <p>Pick a machine to open its build sheet.</p>
        </div>
      </header>
      <section className="panel">
        {machines.length === 0 && <div className="empty">No machines yet.</div>}
        {machines.map((m) => {
          const mine = upgrades.filter((u) => u.machine === m.id);
          const installed = mine.filter((u) => u.status === 'installed');
          const planned = mine.filter((u) => u.status === 'planned');
          const spent = installed.reduce((s, u) => s + (Number(u.cost) || 0), 0);
          return (
            <Link key={m.id} to={`/machines/${m.id}/upgrades`} className="list-row">
              <div className="body">
                <b style={{ color: 'var(--text)' }}>{m.name}</b>
                <small>
                  <span className="num">{installed.length}</span> installed · <span className="num">{planned.length}</span> planned
                </small>
              </div>
              <span className="num" style={{ color: spent ? 'var(--accent)' : 'var(--text-faint)' }}>
                {fmtMoney(spent, true)}
              </span>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
