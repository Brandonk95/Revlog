import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CHANGELOG, compareVersions } from '../lib/changelog.js';
import { useAuth } from '../lib/store.jsx';
import Icon from './Icon.jsx';

/* global __APP_VERSION__, __BUILD_ID__ */
const VERSION = __APP_VERSION__;
const BUILD = __BUILD_ID__;
const SEEN_KEY = 'revlog.seenVersion'; // from before the rename to Glovebox; kept so nobody sees old notes again
const CHECK_EVERY = 5 * 60 * 1000; // matches the CasaOS watchtower interval

/**
 * Two small cards, bottom right:
 *  - "Update ready": a newer build was deployed while this tab was open. Reload to get it.
 *  - "What's new":   shown once after an update, listing the changelog since the last version you saw.
 */
export default function UpdateNotice() {
  const update = useNewBuild();
  const [dismissedBuild, setDismissedBuild] = useState(null);
  const news = useWhatsNew();
  // the quick logger has a Save bar pinned to the bottom: sit above it
  const cls = useLocation().pathname.startsWith('/log/new') ? 'notice raised' : 'notice';

  if (update && update !== dismissedBuild) {
    return (
      <aside className={cls} role="status" aria-live="polite">
        <div className="notice-head">
          <Icon name="refresh" size={16} stroke="var(--accent)" />
          <b>Update ready</b>
        </div>
        <p>A new version of Glovebox was installed. Reload to start using it.</p>
        <div className="actions">
          <button type="button" className="btn ghost small" onClick={() => setDismissedBuild(update)}>
            Later
          </button>
          <button type="button" className="btn primary small" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      </aside>
    );
  }

  if (news) {
    return (
      <aside className={cls} role="status" aria-live="polite" aria-label={`What's new in Glovebox ${VERSION}`}>
        <div className="notice-head">
          <Icon name="sparkle" size={16} stroke="var(--accent)" />
          <b>What’s new</b>
          <span className="num faint">v{VERSION}</span>
        </div>
        <ul>
          {news.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
        <div className="actions">
          <button type="button" className="btn primary small" onClick={news.dismiss}>
            Got it
          </button>
        </div>
      </aside>
    );
  }
  return null;
}

/** Returns the build id of a newer deployed build, or null. Production builds only. */
function useNewBuild() {
  const [newer, setNewer] = useState(null);
  const check = useCallback(async () => {
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const { build } = await res.json();
      if (build && build !== BUILD) setNewer(build);
    } catch {
      /* offline or server restarting: try again next time */
    }
  }, []);

  useEffect(() => {
    if (!import.meta.env.PROD) return undefined;
    const t = setInterval(check, CHECK_EVERY);
    const onVisible = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    check();
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [check]);
  return newer;
}

/** Changelog notes the signed-in user hasn't seen yet (with a dismiss()), or null. */
function useWhatsNew() {
  const { user } = useAuth();
  const [seen, setSeen] = useState(() => localStorage.getItem(SEEN_KEY));

  useEffect(() => {
    if (!user || seen) return;
    // First time this browser has seen a version. Brand-new accounts don't need
    // a "what's new"; accounts from before this feature existed do.
    const isNewAccount = Date.now() - new Date(user.created).getTime() < 24 * 60 * 60 * 1000;
    if (isNewAccount) {
      localStorage.setItem(SEEN_KEY, VERSION);
      setSeen(VERSION);
    }
  }, [user, seen]);

  if (!user) return null;
  if (!seen && Date.now() - new Date(user.created).getTime() < 24 * 60 * 60 * 1000) return null;
  const since = seen || '0.0.0';
  if (compareVersions(VERSION, since) <= 0) return null;
  const notes = CHANGELOG.filter((c) => compareVersions(c.version, since) > 0 && compareVersions(c.version, VERSION) <= 0).flatMap((c) => c.notes);
  if (!notes.length) return null;
  notes.dismiss = () => {
    localStorage.setItem(SEEN_KEY, VERSION);
    setSeen(VERSION);
  };
  return notes;
}
