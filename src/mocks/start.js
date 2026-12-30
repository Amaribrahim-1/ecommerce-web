import { setupWorker } from 'msw/browser';
import { API_URL } from '@/lib/config';

async function isApiRunning() {
  try {
    // Any answer counts, even an error: the server is there.
    await fetch(`${API_URL}/health`, { signal: AbortSignal.timeout(2000) });
    return true;
  } catch {
    return false;
  }
}

// Development only (see src/main.jsx). Returns what the demo API answers (see
// demo-mode.js).
export async function startDemoApi(setting = 'auto') {
  if (setting === 'off') return null;
  let mode = 'all';
  let handlers;
  if (setting === 'on' || !(await isApiRunning())) {
    ({ handlers } = await import('./handlers'));
  } else {
    const { PARTS } = await import('./real-api-parts');
    mode = Object.keys(PARTS);
    handlers = Object.values(PARTS).flat();
  }
  await setupWorker(...handlers).start({ quiet: true, onUnhandledFrame: 'bypass' });
  return mode;
}
