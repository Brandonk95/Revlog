import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';

// In dev, PocketBase runs separately (e.g. `docker compose up`, on :8080)
// and Vite forwards API calls to it. Override with PB_URL=http://host:port.
const PB_URL = process.env.PB_URL || 'http://127.0.0.1:8080';

// Every build gets an id. The app bakes it in and the build also ships it as
// /version.json, so an open tab can notice when a newer build is deployed.
// CI passes the commit SHA; local builds fall back to a timestamp.
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const BUILD_ID = (process.env.GIT_SHA || '').slice(0, 12) || `local-${Date.now().toString(36)}`;

function versionFile() {
  return {
    name: 'glovebox-version-file',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version, build: BUILD_ID }) });
    },
  };
}

export default defineConfig({
  plugins: [react(), versionFile()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __BUILD_ID__: JSON.stringify(BUILD_ID),
  },
  server: {
    port: 5173,
    proxy: {
      '/api': { target: PB_URL, changeOrigin: true },
      '/_': { target: PB_URL, changeOrigin: true },
    },
  },
});
