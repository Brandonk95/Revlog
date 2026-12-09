import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { initials } from '../lib/format.js';
import { useAuth, useData } from '../lib/store.jsx';
import Icon from './Icon.jsx';

const LINKS = [
  { to: '/', label: 'Garage', icon: 'garage', end: true },
  { to: '/log', label: 'Service log', short: 'Log', icon: 'pen' },
  { to: '/upgrades', label: 'Upgrades', icon: 'up' },
  { to: '/schedules', label: 'Schedules', short: 'Due', icon: 'calendar' },
  { to: '/receipts', label: 'Receipts', icon: 'receipt' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
];

/** Shows the data layer's last error as a toast. */
export function ErrorToast() {
  const { error, clearError } = useData();
  useEffect(() => {
    if (!error) return undefined;
    const t = setTimeout(clearError, 6000);
    return () => clearTimeout(t);
  }, [error, clearError]);
  if (!error) return null;
  return (
    <div className="toast error" role="alert">
      {error}
      <button type="button" className="link-btn" style={{ marginLeft: 12 }} onClick={clearError}>
        Dismiss
      </button>
    </div>
  );
}

export function LoadGate({ children }) {
  const { status, error } = useData();
  if (status === 'loading') return <div className="empty" style={{ paddingTop: 80 }}>Loading your garage…</div>;
  if (status === 'error') {
    return (
      <div className="empty" style={{ paddingTop: 80 }}>
        Couldn’t load your garage: {error}
        <div style={{ marginTop: 16 }}>
          <button type="button" className="btn" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      </div>
    );
  }
  return children;
}

export default function Layout() {
  const { user, logout } = useAuth();
  const name = user?.name || user?.email || 'Me';
  const { pathname } = useLocation();
  const showFab = !/\/(new|edit)$/.test(pathname) && pathname !== '/settings';
  const onMachine = pathname.match(/^\/machines\/([^/]+)/)?.[1];
  const fabTo = onMachine && onMachine !== 'new' ? `/log/new?machine=${onMachine}` : '/log/new';
  return (
    <div className="shell">
      <header className="topbar">
        <Link to="/" className="brand">
          <Icon name="logo" size={26} stroke="var(--accent)" />
          <span>Glovebox</span>
        </Link>
        <Link to="/settings" className="avatar" aria-label="Settings and account">
          {initials(name)}
        </Link>
      </header>
      <nav className="sidebar" aria-label="Main">
        <NavLink to="/" className="brand" end>
          <Icon name="logo" size={28} stroke="var(--accent)" />
          <span>Glovebox</span>
        </NavLink>
        <div className="nav">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} aria-label={l.label}>
              <Icon name={l.icon} />
              <span className="label-long" aria-hidden="true">{l.label}</span>
              <span className="label-short" aria-hidden="true">{l.short || l.label}</span>
            </NavLink>
          ))}
        </div>
        <div className="user-card">
          <div className="avatar">{initials(name)}</div>
          <div className="who">
            <b>{name}</b>
            <button type="button" className="link-btn" style={{ fontSize: 12, textAlign: 'left', color: 'var(--text-faint)' }} onClick={logout}>
              Sign out
            </button>
          </div>
        </div>
      </nav>
      <main className="main">
        <LoadGate>
          <Outlet />
        </LoadGate>
      </main>
      {showFab && (
        <Link to={fabTo} className="fab" aria-label="Log entry">
          <Icon name="plus" size={24} />
        </Link>
      )}
      <ErrorToast />
    </div>
  );
}
