// "Install the app" support. Chrome/Edge/Android fire `beforeinstallprompt`;
// we keep it so an Install button can show the browser's prompt later.
// iPhone/iPad Safari never fires it: there you use Share -> Add to Home Screen.
import { useSyncExternalStore } from 'react';

let deferred = null;
let installed = false;
const subs = new Set();
const emit = () => subs.forEach((f) => f());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installed = true;
    emit();
  });
}

export function isStandalone() {
  return (
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true)
  );
}

export function isIOS() {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

const snapshot = () => (installed || isStandalone() ? 'installed' : deferred ? 'prompt' : isIOS() ? 'ios' : 'manual');

/** 'installed' | 'prompt' (one-tap install ready) | 'ios' (Add to Home Screen) | 'manual' (browser menu, or not possible) */
export function useInstallState() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    snapshot,
    () => 'manual',
  );
}

/** Show the browser's install prompt. Resolves true if the user accepted. */
export async function promptInstall() {
  if (!deferred) return false;
  const e = deferred;
  deferred = null;
  emit();
  e.prompt();
  const { outcome } = await e.userChoice;
  return outcome === 'accepted';
}

const DISMISS_KEY = 'glovebox.installDismissed';
export const installDismissed = () => {
  try {
    return !!localStorage.getItem(DISMISS_KEY);
  } catch {
    return true;
  }
};
export const dismissInstall = () => {
  try {
    localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    /* private mode */
  }
};
