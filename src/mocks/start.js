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

// Development only (see src/main.jsx). Returns whether the demo API took over.
export async function startDemoApi(setting = 'auto') {
  if (setting === 'off' || (setting !== 'on' && (await isApiRunning()))) return false;
  const { handlers } = await import('./handlers');
  await setupWorker(...handlers).start({ quiet: true, onUnhandledFrame: 'bypass' });
  return true;
}
