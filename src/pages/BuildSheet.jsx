// Upgrade build sheet for one machine: installed parts, spend by category, planned parts.
import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { AttachReceipt, ReceiptChips } from '../components/Receipts.jsx';
import { UpgradeDialog } from '../components/EditDialogs.jsx';
import { confirmDelete, ProgressBar, Stat } from '../components/ui.jsx';
import { CATEGORY_COLORS } from '../lib/defaults.js';
import { fmtMoney, fmtReadingUnit, fmtShortDate } from '../lib/format.js';
import { useData } from '../lib/store.jsx';

const PRIO_ORDER = { High: 0, Medium: 1, Low: 2 };
const PRIO_COLOR = { High: 'var(--accent)', Medium: 'var(--text-2)', Low: 'var(--text-faint)' };

export default function BuildSheet() {
  const { machine } = useOutletContext();
  const { upgrades, deleteUpgrade, addReceiptsTo, removeReceipt } = useData();
  const [editing, setEditing] = useState(null); // 'new' or an upgrade

  const mine = upgrades.filter((u) => u.machine === machine.id);
  const installed = mine
    .filter((u) => u.status === 'installed')
    .sort((a, b) => (Number(b.installed_reading) || 0) - (Number(a.installed_reading) || 0));
  const planned = mine
    .filter((u) => u.status === 'planned')
    .sort((a, b) => (PRIO_ORDER[a.priority] ?? 3) - (PRIO_ORDER[b.priority] ?? 3));

  const invested = installed.reduce((s, u) => s + (Number(u.cost) || 0), 0);
  const plannedTotal = planned.reduce((s, u) => s + (Number(u.est_cost) || 0), 0);
  const lastInstall = installed.map((u) => u.installed_date).filter(Boolean).sort().pop();

  const byCat = Object.entries(
    installed.reduce((acc, u) => ({ ...acc, [u.category]: (acc[u.category] || 0) + (Number(u.cost) || 0) }), {}),
  ).sort((a, b) => b[1] - a[1]);
  const maxCat = byCat[0]?.[1] || 1;

  return (
    <>
      <section className="stats" aria-label="Build totals">
        <Stat label="Invested" tone="accent">
          {fmtMoney(invested, true)}
        </Stat>
        <Stat label="Installed">{installed.length}</Stat>
        <Stat label="Planned">
          {planned.length} · {fmtMoney(plannedTotal, true)}
        </Stat>
        <Stat label="Last install">{lastInstall ? fmtShortDate(lastInstall) : '—'}</Stat>
      </section>

      <div className="row-wrap">
        <section className="panel col-main">
          <h2>Installed parts</h2>
          {installed.length === 0 ? (
            <div className="empty">
              Nothing installed yet.{' '}
              <Link to={`/log/new?machine=${machine.id}&type=Upgrade`} style={{ color: 'var(--accent)' }}>
                Log an upgrade
              </Link>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data stack" style={{ minWidth: 640 }}>
                <thead>
                  <tr>
                    <th>Part</th>
                    <th>Category</th>
                    <th className="r">Installed at</th>
                    <th>Receipt</th>
                    <th className="r">Cost</th>
                    <th className="r no-print">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {installed.map((u) => {
                    const receipts = u.receipts || [];
                    return (
                      <tr key={u.id}>
                        <td className="c-main">
                          <div style={{ fontWeight: 500 }}>{u.part}</div>
                          {u.brand && <div className="sub">{u.brand}</div>}
                        </td>
                        <td className="c-meta">
                          <span className="cat">
                            <span className="swatch" style={{ background: CATEGORY_COLORS[u.category] || CATEGORY_COLORS.Other }} />
                            {u.category}
                          </span>
                        </td>
                        <td className="r num nowrap c-meta">
                          {fmtReadingUnit(u.installed_reading, machine.meter_unit)}
                          <div className="sub">{fmtShortDate(u.installed_date)}</div>
                        </td>
                        <td className="c-meta" style={{ flexBasis: '100%' }}>
                          {receipts.length ? (
                            <ReceiptChips receipts={receipts} onRemove={(r) => confirmDelete(r.name) && removeReceipt('upgrades', u.id, r.id)} />
                          ) : (
                            <span className="faint hide-sm">None</span>
                          )}
                        </td>
                        <td className="r num c-aside">{fmtMoney(u.cost, true)}</td>
                        <td className="r nowrap no-print c-full">
                          <AttachReceipt compact label="Receipt" onAdded={(saved) => addReceiptsTo('upgrades', u.id, saved)} />
                          <button type="button" className="link-btn" style={{ marginLeft: 12 }} onClick={() => setEditing(u)}>
                            Edit
                          </button>
                          <button
                            type="button"
                            className="link-btn"
                            style={{ marginLeft: 12, color: 'var(--danger)' }}
                            onClick={() => confirmDelete(u.part) && deleteUpgrade(u.id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="col-side">
          <section className="panel">
            <h2>Spend by category</h2>
            {byCat.length === 0 && <div className="empty">No spend yet.</div>}
            {byCat.map(([name, amt]) => (
              <div key={name} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span style={{ color: 'var(--text-2)' }}>{name}</span>
                  <span className="num">{fmtMoney(amt, true)}</span>
                </div>
                <ProgressBar thick pct={Math.round((amt / maxCat) * 100)} color={CATEGORY_COLORS[name] || CATEGORY_COLORS.Other} />
              </div>
            ))}
          </section>

          <section className="panel" style={{ gap: 4 }}>
            <div className="panel-head" style={{ marginBottom: 8 }}>
              <h2>Planned</h2>
              <button type="button" className="btn small no-print" onClick={() => setEditing('new')}>
                <Icon name="plus" size={14} /> Add
              </button>
            </div>
            {planned.length === 0 && <div className="empty">No planned parts.</div>}
            {planned.map((u) => (
              <div key={u.id} className="list-row" style={{ padding: '11px 0' }}>
                <div className="body">
                  <b>{u.part}</b>
                  <small style={{ color: PRIO_COLOR[u.priority] }}>{u.priority || 'Medium'} priority</small>
                </div>
                <span className="num muted" style={{ fontSize: 13 }}>
                  est {fmtMoney(u.est_cost, true)}
                </span>
                <span className="no-print" style={{ display: 'flex', gap: 4 }}>
                  <button type="button" className="icon-btn" title="Edit" aria-label={`Edit ${u.part}`} onClick={() => setEditing(u)}>
                    <Icon name="edit" size={16} />
                  </button>
                  <Link to={`/log/new?upgrade=${u.id}`} className="icon-btn" title="Mark installed" aria-label={`Mark ${u.part} installed`}>
                    <Icon name="check" size={16} />
                  </Link>
                  <button type="button" className="icon-btn" title="Remove" aria-label={`Remove ${u.part}`} onClick={() => confirmDelete(u.part) && deleteUpgrade(u.id)}>
                    <Icon name="trash" size={16} />
                  </button>
                </span>
              </div>
            ))}
          </section>
        </div>
      </div>

      {editing && (
        <UpgradeDialog upgrade={editing === 'new' ? null : editing} machine={machine} onClose={() => setEditing(null)} />
      )}
    </>
  );
}
