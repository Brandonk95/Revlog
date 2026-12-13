import { useRef, useState } from 'react';
import { useToast } from '../components/ui.jsx';
import { exportEntriesCsv, exportPartsCsv } from '../lib/export.js';
import { errorMessage } from '../lib/pb.js';
import { InstallSection } from '../components/InstallApp.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { useAuth, useData } from '../lib/store.jsx';

const PHASE1_KEY = 'revlog:data:v1'; // the browser-only prototype's storage

function readPhase1() {
  try {
    const raw = localStorage.getItem(PHASE1_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function Settings() {
  const { user, updateName, changePassword, logout } = useAuth();
  const { machines, entries, upgrades, exportData, importData, loadSample, clearAll } = useData();
  const [name, setName] = useState(user?.name || '');
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [busy, setBusy] = useState('');
  const [toast, showToast] = useToast();
  const fileRef = useRef(null);
  const [phase1, setPhase1] = useState(readPhase1);

  async function run(label, fn, done) {
    setBusy(label);
    try {
      const ok = await fn();
      if (ok !== undefined && done) showToast(done);
    } catch (err) {
      showToast(errorMessage(err));
    } finally {
      setBusy('');
    }
  }

  function download() {
    const blob = new Blob([JSON.stringify(exportData(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `glovebox-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function onImport(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    let json;
    try {
      json = JSON.parse(await file.text());
    } catch {
      return showToast('That file isn’t valid JSON.');
    }
    run('import', () => importData(json), 'Backup imported');
  }

  return (
    <div className="page" style={{ maxWidth: 720 }}>
      <header className="page-head">
        <div className="titles">
          <h1>Settings</h1>
          <p>Signed in as {user?.email}</p>
        </div>
        <button type="button" className="btn" onClick={logout}>
          Sign out
        </button>
      </header>

      <section className="panel">
        <h2>Profile</h2>
        <form
          style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}
          onSubmit={(e) => {
            e.preventDefault();
            run('name', () => updateName(name), 'Name saved');
          }}
        >
          <label className="field" style={{ flex: '1 1 240px' }}>
            <span>Display name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </label>
          <button type="submit" className="btn primary" style={{ alignSelf: 'center' }} disabled={busy === 'name'}>
            Save
          </button>
        </form>
      </section>

      <section className="panel">
        <h2>Password</h2>
        <form
          style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (newPw.length < 8) return showToast('Use at least 8 characters.');
            run('pw', async () => {
              await changePassword(oldPw, newPw);
              setOldPw('');
              setNewPw('');
            }, 'Password changed');
          }}
        >
          <div className="grid-2">
            <label className="field">
              <span>Current password</span>
              <PasswordInput autoComplete="current-password" value={oldPw} onChange={(e) => setOldPw(e.target.value)} required />
            </label>
            <label className="field">
              <span>New password</span>
              <PasswordInput autoComplete="new-password" minLength={8} value={newPw} onChange={(e) => setNewPw(e.target.value)} required />
            </label>
          </div>
          <div className="actions" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn" disabled={busy === 'pw'}>
              Change password
            </button>
          </div>
        </form>
      </section>

      {phase1 && (
        <section className="panel" style={{ borderColor: 'var(--hint-border)' }}>
          <h2>Data from the prototype</h2>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            This browser still has data from the offline prototype ({phase1.machines?.length || 0} machines,{' '}
            {phase1.entries?.length || 0} entries). Copy it into your account? Receipt files from the prototype aren’t copied.
          </p>
          <div className="actions">
            <button
              type="button"
              className="btn primary"
              disabled={!!busy}
              onClick={() =>
                run('p1', async () => {
                  const ok = await importData(phase1);
                  if (ok) {
                    localStorage.removeItem(PHASE1_KEY);
                    setPhase1(null);
                  }
                  return ok;
                }, 'Prototype data copied to your account')
              }
            >
              {busy === 'p1' ? 'Copying…' : 'Copy to my account'}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                localStorage.removeItem(PHASE1_KEY);
                setPhase1(null);
              }}
            >
              Discard it
            </button>
          </div>
        </section>
      )}

      <InstallSection />

      <section className="panel">
        <h2>Backup and export</h2>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>
          Download machines, entries, upgrades and schedules as JSON. Receipt files stay on the server; back up the
          server’s data folder to keep those.
        </p>
        <div className="actions">
          <button type="button" className="btn" onClick={download}>
            Download backup
          </button>
          <button type="button" className="btn" disabled={entries.length === 0} onClick={() => exportEntriesCsv(entries, machines)}>
            All entries (CSV)
          </button>
          <button type="button" className="btn" disabled={upgrades.length === 0} onClick={() => exportPartsCsv(upgrades, machines)}>
            All parts (CSV)
          </button>
          <button type="button" className="btn" disabled={!!busy} onClick={() => fileRef.current.click()}>
            {busy === 'import' ? 'Importing…' : 'Import backup'}
          </button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={onImport} />
        </div>
      </section>

      <section className="panel">
        <h2>Reset</h2>
        <div className="actions">
          <button
            type="button"
            className="btn"
            disabled={!!busy}
            onClick={() =>
              window.confirm('Replace your garage with the sample garage? Your machines, entries and receipts will be deleted.') &&
              run('sample', loadSample, 'Sample garage loaded')
            }
          >
            {busy === 'sample' ? 'Loading…' : 'Load sample garage'}
          </button>
          <button
            type="button"
            className="btn danger"
            disabled={!!busy || machines.length === 0}
            onClick={() =>
              window.confirm('Delete every machine, entry, upgrade and receipt in your account? This can’t be undone.') &&
              run('clear', clearAll, 'All data deleted')
            }
          >
            {busy === 'clear' ? 'Deleting…' : 'Delete all my data'}
          </button>
        </div>
      </section>
      {toast}
    </div>
  );
}
