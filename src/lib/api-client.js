import { ApiError } from './api-error';
import { API_URL } from './config';
import { endSession, getSession } from './session';

function buildUrl(path, params) {
  const url = new URL(API_URL + path);
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value);
  }
  return url;
}

// Returns the whole success body: { data, meta }. `anonymous` leaves the token
// out, so a 401 from login means "wrong password", not "session ended".
async function request(method, path, { body, params, signal, anonymous = false } = {}) {
  const token = anonymous ? null : getSession()?.token;
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  let payload;
  try {
    response = await fetch(buildUrl(path, params), {
      method,
      headers,
      signal,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    payload = await response.json().catch((error) => {
      if (error.name === 'AbortError') throw error;
      return null; // Not JSON, for example an error page from a proxy.
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError({ status: 0, message: 'Network error' });
  }

  if (response.ok && payload) return { data: payload.data, meta: payload.meta };

  const error = new ApiError({
    status: response.ok ? 502 : response.status,
    message: payload?.message ?? '',
    details: payload?.details,
    retryAfter: Number(response.headers.get('Retry-After')) || undefined,
  });

  // Only if this is still the current token: a slow request sent before a
  // password change must not end the new session.
  if (error.status === 401 && token && getSession()?.token === token) {
    endSession({ type: 'expired', message: error.message });
  }
  throw error;
}

const unwrap = (promise) => promise.then(({ data }) => data);

export const api = {
  get: (path, options) => unwrap(request('GET', path, options)),
  // For lists: keeps `meta` (page, limit, total, totalPages).
  getPage: (path, options) => request('GET', path, options),
  post: (path, body, options) => unwrap(request('POST', path, { ...options, body })),
  patch: (path, body, options) => unwrap(request('PATCH', path, { ...options, body })),
  delete: (path, options) => unwrap(request('DELETE', path, options)),
};
