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
// answers 401, one that does not answers 404. A part is real only when all its
// routes are.
// Only the first route of a router can be found out like this. The backend
// checks the token for a whole router at once (router.use), so after that every
// path under it answers 401, also one that was never built. A router that is
// built in steps is therefore named in HALF_BUILT, by hand.
const ID = '0'.repeat(24);
const PARTS = {
  placeOrder: [['POST', '/orders']],
  orders: [
    ['GET', '/users/me/orders'],
    ['POST', `/users/me/orders/${ID}/cancel`],
  ],
  manageOrders: [
    ['GET', '/admin/orders'],
    ['POST', `/admin/orders/${ID}/accept`],
    ['POST', `/admin/orders/${ID}/pack`],
    ['POST', `/admin/orders/${ID}/ship`],
    ['POST', `/admin/orders/${ID}/deliver`],
    ['POST', `/admin/orders/${ID}/mark-paid`],
    ['POST', `/admin/orders/${ID}/cancel`],
  ],
  returns: [
    ['GET', '/users/me/return-requests'],
    ['GET', '/admin/return-requests'],
  ],
  sales: [['GET', '/admin/reports/sales']],
  lowStock: [['GET', '/admin/reports/low-stock']],
};

// manageOrders waits for mark-paid (P6-T03) and cancel (P6-T04). Take it out when
// both are done.
const HALF_BUILT = ['manageOrders'];

async function isMissing(routes) {
  try {
    for (const [method, path] of routes) {
      const { status } = await fetch(API_URL + path, { method });
      if (status === 404) return true;
    }
    return false;
  } catch {
    return true;
  }
}

async function missingParts() {
  const names = Object.keys(PARTS);
  const missing = await Promise.all(
    names.map((name) => HALF_BUILT.includes(name) || isMissing(PARTS[name])),
  );
  return names.filter((_, index) => missing[index]);
}

// Development only (see src/main.jsx). Returns what the demo API answers (see
// demo-mode.js).
export async function startDemoApi(setting = 'auto') {
  if (setting === 'off') return null;
  const mode = setting === 'on' || !(await isApiRunning()) ? 'all' : await missingParts();
  if (mode.length === 0) return null;
  const handlers =
    mode === 'all'
      ? (await import('./handlers')).handlers
      : (await import('./real-api-parts')).handlersOf(mode);
  await setupWorker(...handlers).start({ quiet: true, onUnhandledFrame: 'bypass' });
  return mode;
}
