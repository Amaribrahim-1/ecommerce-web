import { setupWorker } from 'msw/browser';
import { API_URL } from '@/lib/config';
import { handlers } from './handlers';

async function isApiRunning() {
  try {
    // Any answer counts, even an error: the server is there.
    await fetch(`${API_URL}/health`, { signal: AbortSignal.timeout(2000) });
    return true;
  } catch {
    return false;
  }
}

// Development only (see src/main.jsx). Returns whether the demo API is in use.
export async function startDemoApi(mode = 'auto') {
  if (mode === 'off') return false;
  if (mode !== 'on' && (await isApiRunning())) return false;
  await setupWorker(...handlers).start({ quiet: true, onUnhandledFrame: 'bypass' });
  return true;
}
