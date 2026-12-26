import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { msw } from 'msw/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // msw only serves the service worker script of the demo API, and only in
  // development: `apply` keeps the script out of the production build.
  plugins: [react(), tailwindcss(), { ...msw({ mode: 'worker-only' }), apply: 'serve' }],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  // The API's CORS allow-list has this exact origin, so another port would
  // only look like it works. Fail instead of moving to the next free one.
  server: { port: 5173, strictPort: true },
  // The end-to-end tests run beside the dev server. Two servers cannot share one
  // cache folder (Vite refuses), so the tests have their own.
  cacheDir: process.env.E2E ? 'node_modules/.vite-e2e' : 'node_modules/.vite',
  test: {
    include: ['tests/unit/**/*.test.js'],
  },
});
