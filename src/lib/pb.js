// The one shared PocketBase client. In production the app is served by PocketBase
// itself, so the API lives on the same origin. In dev, Vite proxies /api to it.
import PocketBase from 'pocketbase';

export const pb = new PocketBase(window.location.origin);

// Don't cancel the first of two identical in-flight requests (React StrictMode
// double-runs effects in dev, and we fire several list calls in parallel).
pb.autoCancellation(false);

/** Turn a PocketBase error into one readable sentence. */
export function errorMessage(err) {
  if (!err) return 'Something went wrong.';
  if (err.status === 0) return 'Can’t reach the server. Check your connection.';
  const fields = err.response?.data;
  if (fields && typeof fields === 'object') {
    const first = Object.entries(fields)[0];
    if (first) {
      const [field, info] = first;
      return `${field.replace(/_/g, ' ')}: ${info?.message || 'invalid value'}`;
    }
  }
  return err.response?.message || err.message || 'Something went wrong.';
}
