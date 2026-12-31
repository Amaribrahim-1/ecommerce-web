import { useSyncExternalStore } from 'react';

// The only module that touches the stored token. The user id is kept beside it
// so cached private data can be keyed by user (see features/auth/api.js). The
// role is a hint for what to load while the account is on its way; what the
// account says wins, and the API checks every request.
//
// The demo API gets its own key: trying the demo must not log the user out of
// the real API, and a demo token must never be sent to it.
let storageKey = 'dukkan.session';

let current = null;
// Why the last session ended: { type: 'logout' } or { type: 'expired', message }.
let ending = null;
const listeners = new Set();

function parse(raw) {
  try {
    const value = JSON.parse(raw);
    const { token, userId, role } = value ?? {};
    return token && userId ? { token, userId, role } : null;
  } catch {
    return null;
  }
}

function read() {
  try {
    return parse(localStorage.getItem(storageKey));
  } catch {
    // Storage can be blocked by the browser; the session then lives in memory.
    return null;
  }
}

function write(value) {
  try {
    if (value) localStorage.setItem(storageKey, JSON.stringify(value));
    else localStorage.removeItem(storageKey);
  } catch {
    // See read().
  }
}

function update(next, nextEnding) {
  current = next;
  ending = nextEnding;
  for (const listener of listeners) listener();
}

export function initSession({ demo = false } = {}) {
  storageKey = demo ? 'dukkan.demo-session' : 'dukkan.session';
  current = read();
  ending = null;
}

export const getSession = () => current;

export function startSession({ token, user }) {
  const next = { token, userId: user._id, role: user.role };
  write(next);
  update(next, null);
}

export function endSession(reason = { type: 'logout' }) {
  write(null);
  update(null, reason);
}

export const getSessionEnding = () => ending;

export function clearSessionEnding() {
  ending = null;
}

export function onSessionChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useSession = () => useSyncExternalStore(onSessionChange, getSession);

// Logging in, logging out or changing the password in another tab. The event
// only fires in the tabs that did not make the change.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== storageKey && event.key !== null) return;
    const next = event.key === null ? null : parse(event.newValue);
    update(next, next ? null : { type: 'logout' });
  });
}
