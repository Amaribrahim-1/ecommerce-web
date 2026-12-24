import { http, HttpResponse } from 'msw/http';
import { API_URL } from '@/lib/config';
import {
  changePasswordRequestSchema,
  createAddressRequestSchema,
  emailRequestSchema,
  loginRequestSchema,
  profileRequestSchema,
  registerRequestSchema,
  resetPasswordRequestSchema,
  updateAddressRequestSchema,
} from './schemas';
import { hash, loadDb, newId, randomHex, saveDb } from './db';

// Follows the backend's auth and users modules: same paths, status codes and
// messages. It only stands in while the real API is not running.
class Failure extends Error {
  constructor(status, message, details) {
    super(message);
    Object.assign(this, { status, details });
  }
}

const ok = (data, status = 200) => HttpResponse.json({ status: 'success', data }, { status });

const publicUser = (user) =>
  Object.fromEntries(Object.entries(user).filter(([key]) => key !== 'passwordHash'));

async function readBody(request, schema) {
  const result = schema.safeParse(await request.json().catch(() => ({})));
  if (result.success) return result.data;
  const details = result.error.issues.map((issue) => ({
    location: 'body',
    path: issue.path.join('.') || 'body',
    message: issue.message,
  }));
  throw new Failure(400, 'Invalid request data.', details);
}

function authenticate(request, db, { customerOnly = false } = {}) {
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

function issueToken(db, user) {
  const token = `demo-${randomHex(16)}`;
  db.tokens[token] = user._id;
  return token;
}

function revokeTokens(db, user) {
  for (const [token, userId] of Object.entries(db.tokens)) {
    if (userId === user._id) delete db.tokens[token];
  }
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
function handle(method, path, resolve, { limited = false } = {}) {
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

const findAddress = (user, id) => {
  const address = user.addresses.find((item) => item._id === id);
  if (!address) throw new Failure(404, 'Address not found');
  return address;
};

export const handlers = [
  handle('get', '/health', () => ok(null)),

  handle(
    'post',
    '/auth/register',
    async ({ request, db }) => {
      const { name, email, phone, password } = await readBody(request, registerRequestSchema);
      if (db.users.some((user) => user.email === email)) {
        throw new Failure(409, 'A record with this email already exists.');
      }
      const now = new Date().toISOString();
      const user = {
        _id: newId(),
        name,
        email,
        phone,
        role: 'customer',
        isActive: true,
        addresses: [],
        createdAt: now,
        updatedAt: now,
        passwordHash: await hash(password),
      };
      db.users.push(user);
      return ok({ user: publicUser(user), token: issueToken(db, user) }, 201);
    },
    { limited: true },
  ),

  handle(
    'post',
    '/auth/login',
    async ({ request, db }) => {
      const { email, password } = await readBody(request, loginRequestSchema);
      const user = db.users.find((item) => item.email === email);
      if (!user || user.passwordHash !== (await hash(password))) {
        throw new Failure(401, 'Invalid email or password');
      }
      if (!user.isActive) throw new Failure(403, 'Your account has been deactivated');
      return ok({ user: publicUser(user), token: issueToken(db, user) });
    },
    { limited: true },
  ),

  handle(
    'patch',
    '/auth/password',
    async ({ request, db }) => {
      const user = authenticate(request, db);
      const body = await readBody(request, changePasswordRequestSchema);
      if (user.passwordHash !== (await hash(body.currentPassword))) {
        const message = 'Current password is incorrect';
        throw new Failure(400, message, [{ location: 'body', path: 'currentPassword', message }]);
      }
      user.passwordHash = await hash(body.newPassword);
      revokeTokens(db, user);
      return ok({ user: publicUser(user), token: issueToken(db, user) });
    },
    { limited: true },
  ),

  handle(
    'post',
    '/auth/forgot-password',
    async ({ request, db }) => {
      const { email } = await readBody(request, emailRequestSchema);
      const user = db.users.find((item) => item.email === email && item.isActive);
      if (user) {
        const token = randomHex(32);
        db.resets = { [token]: { userId: user._id, expiresAt: Date.now() + 10 * 60 * 1000 } };
        // Stands in for the email.
        console.info(`Demo reset link: ${location.origin}/reset-password?token=${token}`);
      }
      return ok({
        message: 'If an account with this email exists, a password reset link has been sent to it.',
      });
    },
    { limited: true },
  ),

  handle(
    'post',
    '/auth/reset-password',
    async ({ request, db }) => {
      const { resetToken, newPassword } = await readBody(request, resetPasswordRequestSchema);
      const reset = db.resets[resetToken];
      const user = db.users.find((item) => item._id === reset?.userId);
      if (!user || reset.expiresAt < Date.now()) {
        throw new Failure(400, 'Invalid or expired reset token');
      }
      user.passwordHash = await hash(newPassword);
      revokeTokens(db, user);
      delete db.resets[resetToken];
      return ok({ message: 'Your password has been reset. Please log in again.' });
    },
    { limited: true },
  ),

  handle('get', '/users/me', ({ request, db }) =>
    ok({ user: publicUser(authenticate(request, db)) }),
  ),

  handle('patch', '/users/me', async ({ request, db }) => {
    const user = authenticate(request, db);
    Object.assign(user, await readBody(request, profileRequestSchema));
    return ok({ user: publicUser(user) });
  }),

  handle('get', '/users/me/addresses', ({ request, db }) =>
    ok({ addresses: authenticate(request, db, { customerOnly: true }).addresses }),
  ),

  handle('post', '/users/me/addresses', async ({ request, db }) => {
    const user = authenticate(request, db, { customerOnly: true });
    const fields = await readBody(request, createAddressRequestSchema);
    if (user.addresses.length >= 10) throw new Failure(409, 'You can save at most 10 addresses');
    const address = { _id: newId(), ...fields, isDefault: user.addresses.length === 0 };
    user.addresses.push(address);
    return ok({ address }, 201);
  }),

  handle('patch', '/users/me/addresses/:addressId', async ({ request, params, db }) => {
    const user = authenticate(request, db, { customerOnly: true });
    const { isDefault, ...fields } = await readBody(request, updateAddressRequestSchema);
    const address = findAddress(user, params.addressId);
    for (const [key, value] of Object.entries(fields)) {
      if (value === null) delete address[key];
      else if (value !== undefined) address[key] = value;
    }
    if (isDefault) for (const item of user.addresses) item.isDefault = item === address;
    return ok({ address });
  }),

  handle('delete', '/users/me/addresses/:addressId', ({ request, params, db }) => {
    const user = authenticate(request, db, { customerOnly: true });
    const address = findAddress(user, params.addressId);
    user.addresses = user.addresses.filter((item) => item !== address);
    if (address.isDefault && user.addresses.length > 0) user.addresses[0].isDefault = true;
    return ok({ addresses: user.addresses });
  }),
];
