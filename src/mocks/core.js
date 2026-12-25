import { http, HttpResponse } from 'msw/http';
import { API_URL } from '@/lib/config';
import { loadDb, saveDb } from './db';

// An expected error of the demo API, answered in the shape of the real one.
export class Failure extends Error {
  constructor(status, message, details) {
    super(message);
    Object.assign(this, { status, details });
  }
}

export const ok = (data, { status = 200, meta } = {}) =>
  HttpResponse.json({ status: 'success', data, ...(meta && { meta }) }, { status });

function check(location, value, schema) {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const details = result.error.issues.map((issue) => ({
    location,
    path: issue.path.join('.') || location,
    message: issue.message,
  }));
  throw new Failure(400, 'Invalid request data.', details);
}

export const readBody = async (request, schema) =>
  check('body', await request.json().catch(() => ({})), schema);

export const readQuery = (request, schema) =>
  check('query', Object.fromEntries(new URL(request.url).searchParams), schema);

export function authenticate(request, db, { customerOnly = false } = {}) {
  const header = request.headers.get('authorization');
  if (!header?.startsWith('Bearer ')) {
    throw new Failure(401, 'You are not logged in. Please log in to get access.');
  }
  const userId = db.tokens[header.slice('Bearer '.length)];
  const user = db.users.find((item) => item._id === userId);
  if (!user) throw new Failure(401, 'Invalid token. Please log in again.');
  if (!user.isActive) {
    throw new Failure(401, 'This account is no longer available. Please log in again.');
  }
  if (customerOnly && user.role !== 'customer') {
    throw new Failure(403, 'You do not have permission to perform this action.');
  }
  return user;
}

// 10 requests per 15 minutes per auth route, like the backend's defaults.
const hits = new Map();
function limit(route) {
  const now = Date.now();
  const recent = (hits.get(route) ?? []).filter((time) => now - time < 15 * 60 * 1000);
  recent.push(now);
  hits.set(route, recent);
  if (recent.length > 10) throw new Failure(429, 'Too many requests. Please try again later.');
}

// One request at a time on one copy of the data, saved only when it succeeds.
let queue = Promise.resolve();
export function handle(method, path, resolve, { limited = false } = {}) {
  const run = async (info) => {
    try {
      if (limited) limit(path);
      const db = await loadDb();
      const response = await resolve({ ...info, db });
      saveDb(db);
      return response;
    } catch (error) {
      if (!(error instanceof Failure)) throw error;
      const { status, message, details } = error;
      return HttpResponse.json(
        { status: 'fail', message, ...(details && { details }) },
        { status },
      );
    }
  };
  return http[method](API_URL + path, (info) => {
    const result = queue.then(() => run(info));
    queue = result.catch(() => {});
    return result;
  });
}
