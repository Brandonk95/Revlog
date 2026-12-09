import { useState } from 'react';
import { dismissInstall, installDismissed, promptInstall, useInstallState } from '../lib/install.js';
import Icon from './Icon.jsx';

const ShareIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Share" style={{ verticalAlign: '-3px' }}>
    <path d="M12 3v12M7 8l5-5 5 5" />
    <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
  </svg>
);

function IosSteps() {
  return (
    <ol className="install-steps">
      <li>
        Open Glovebox in <b>Safari</b> and tap <b>Share</b> <ShareIcon />.
      </li>
      <li>
        Scroll down and tap <b>Add to Home Screen</b>.
      </li>
      <li>
        Tap <b>Add</b>. Glovebox opens full screen from your home screen.
      </li>
    </ol>
  );
}

/** Settings section: always explains how to install, whatever the browser. */
export function InstallSection() {
  const state = useInstallState();
  return (
    <section className="panel">
      <h2>Install the app</h2>
      {state === 'installed' && <p className="muted" style={{ margin: 0 }}>Glovebox is installed. You’re using the app version right now.</p>}
      {state === 'prompt' && (
        <>
          <p className="muted" style={{ margin: 0 }}>Put Glovebox on your home screen or desktop. It opens full screen like a regular app.</p>
          <div className="actions">
            <button type="button" className="btn primary" onClick={promptInstall}>
              <Icon name="plus" size={16} /> Install Glovebox
            </button>
          </div>
        </>
      )}
      {state === 'ios' && (
        <>
          <p className="muted" style={{ margin: 0 }}>Add Glovebox to your home screen and it opens full screen like a regular app.</p>
          <IosSteps />
        </>
      )}
      {state === 'manual' && (
        <>
          <p className="muted" style={{ margin: 0 }}>
            In Chrome or Edge, open the browser menu (<b>⋮</b>) and choose <b>Install app</b> or <b>Add to Home screen</b>. On an iPhone, use
            Safari’s Share button, then <b>Add to Home Screen</b>.
          </p>
          {typeof window !== 'undefined' && !window.isSecureContext && (
            <p className="hint" style={{ margin: 0 }}>
              <Icon name="sparkle" size={16} />
              <span>
                Android and desktop browsers only offer to install sites served over <b>https://</b>. Open Glovebox through your HTTPS address
                (a reverse proxy or Tailscale, for example) to get the Install option. iPhones can add it to the home screen either way.
              </span>
            </p>
          )}
        </>
      )}
    </section>
  );
}

/** Small dismissible card on the garage for phones/tablets that can install. */
export function InstallBanner() {
  const state = useInstallState();
  const [hidden, setHidden] = useState(installDismissed);
  const touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  const [showSteps, setShowSteps] = useState(false);
  if (hidden || !touch || (state !== 'prompt' && state !== 'ios')) return null;
  const close = () => {
    dismissInstall();
    setHidden(true);
  };
  return (
    <div className="install-banner" role="region" aria-label="Install Glovebox">
      <img src="/icons/icon-192.png" alt="" width="44" height="44" />
      <div className="install-text">
        <b>Get the Glovebox app</b>
        <span>Full screen, right on your home screen.</span>
        {showSteps && <IosSteps />}
      </div>
      <div className="install-actions">
        {state === 'prompt' ? (
          <button type="button" className="btn primary small" onClick={async () => (await promptInstall()) && close()}>
            Install
          </button>
        ) : (
          !showSteps && (
            <button type="button" className="btn primary small" onClick={() => setShowSteps(true)}>
              How
            </button>
          )
        )}
        <button type="button" className="icon-btn" aria-label="Not now" onClick={close}>
          <Icon name="x" size={16} />
        </button>
      </div>
    </div>
  );
}
