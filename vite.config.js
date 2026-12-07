import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, PocketBase runs separately (e.g. `docker compose up`, on :8080)
// and Vite forwards API calls to it. Override with PB_URL=http://host:port.
const PB_URL = process.env.PB_URL || 'http://127.0.0.1:8080';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: PB_URL, changeOrigin: true },
      '/_': { target: PB_URL, changeOrigin: true },
    },
  },
});
