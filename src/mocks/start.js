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

// Asks without a token, so nothing can happen there: a route that exists
// answers 401, one that does not answers 404.
const ORDER_ROUTES = [
  ['POST', '/orders'],
  ['GET', '/users/me/orders'],
  ['POST', `/users/me/orders/${'0'.repeat(24)}/cancel`],
];
async function hasOrders() {
  try {
    for (const [method, path] of ORDER_ROUTES) {
      const { status } = await fetch(API_URL + path, { method });
      if (status === 404) return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function chooseMode(setting) {
  if (setting === 'off') return null;
  if (setting === 'on' || !(await isApiRunning())) return 'all';
  return (await hasOrders()) ? null : 'orders';
}

// Development only (see src/main.jsx). Returns what the demo API answers (see
// demo-mode.js).
export async function startDemoApi(setting = 'auto') {
  const mode = await chooseMode(setting);
  if (!mode) return null;
  const handlers =
    mode === 'all'
      ? (await import('./handlers')).handlers
      : (await import('./real-api-orders')).realApiOrderHandlers;
  await setupWorker(...handlers).start({ quiet: true, onUnhandledFrame: 'bypass' });
  return mode;
}
