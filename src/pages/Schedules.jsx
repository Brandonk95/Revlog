import { Link } from 'react-router-dom';
import DoneButton from '../components/DoneButton.jsx';
import { ProgressBar, StatusPill } from '../components/ui.jsx';
import { isActive, machineSchedules } from '../lib/status.js';
import { useData } from '../lib/store.jsx';

export default function Schedules() {
  const { machines, schedules } = useData();
  const all = machines
    .filter(isActive)
    .flatMap((m) => machineSchedules(m, schedules).map((s) => ({ ...s, machine: m })))
    .sort((a, b) => b.urgency - a.urgency);
  const counts = { over: 0, soon: 0, ok: 0 };
  all.forEach((s) => counts[s.status]++);

  return (
    <div className="page">
      <header className="page-head">
        <div className="titles">
          <h1>Schedules</h1>
          <p>
            <span className="num">{all.length}</span> intervals · <span className="num">{counts.over}</span> overdue ·{' '}
            <span className="num">{counts.soon}</span> due soon
          </p>
        </div>
      </header>
      <section className="panel">
        {all.length === 0 ? (
          <div className="empty">No intervals yet. Log a service entry and Glovebox sets the next one for you.</div>
        ) : (
          <div className="table-wrap">
            <table className="data stack">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Status</th>
                  <th style={{ width: '25%' }}>Progress</th>
                  <th className="r">Due</th>
                  <th className="r">
                    <span className="sr-only">Mark done</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {all.map((s) => (
                  <tr key={s.schedule.id}>
                    <td className="c-main">
                      <div style={{ fontWeight: 500 }}>{s.schedule.task}</div>
                      <div className="sub">
                        <Link to={`/machines/${s.machine.id}/schedule`}>{s.machine.name}</Link>
                      </div>
                    </td>
                    <td className="c-meta">
                      <StatusPill status={s.status} />
                    </td>
                    <td className="c-meta c-grow">
                      <ProgressBar pct={s.pct} status={s.status} />
                    </td>
                    <td className={`r num nowrap c-aside t-${s.status}`}>{s.when}</td>
                    <td className="r c-meta c-end">
                      <DoneButton schedule={s.schedule} machine={s.machine} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
