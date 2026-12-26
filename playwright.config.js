import { defineConfig, devices } from '@playwright/test';

// Runs on the demo API and its own port, so it never touches the real data or
// the dev server on 5173.
const port = 5199;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    channel: 'chrome',
    screenshot: 'only-on-failure',
    // The demo photos live on another site. Tests must not need it, so they run
    // with the "no photo" placeholder.
    launchOptions: { args: ['--host-resolver-rules=MAP cdn.dummyjson.com ~NOTFOUND'] },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npx vite --port ${port}`,
    url: `http://localhost:${port}`,
    env: { VITE_DEMO: 'on', E2E: 'true' },
    reuseExistingServer: true,
  },
});
