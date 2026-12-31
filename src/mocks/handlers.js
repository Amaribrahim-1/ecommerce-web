import { adminHandlers } from './admin-handlers';
import { cartHandlers } from './cart-handlers';
import { catalogAdminHandlers } from './catalog-admin-handlers';
import { catalogHandlers } from './catalog-handlers';
import { couponAdminHandlers } from './coupon-admin-handlers';
import { authenticate, Failure, handle, mergePatch, ok, publicUser, readBody } from './core';
import { checkoutHandlers } from './checkout-handlers';
import { hash } from './db';
import { newId, randomHex } from './ids';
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

const findAddress = (user, id) => {
  const address = user.addresses.find((item) => item._id === id);
  if (!address) throw new Failure(404, 'Address not found');
  return address;
};

// Follows the backend's modules: same paths, status codes and messages. It only
// stands in while the real API is not running.
export const handlers = [
  handle('get', '/health', () => ok(null)),
  handle('get', '/delivery-governorates', ({ db }) => {
    const governorates = db.shippingZones
      .filter(({ isActive }) => isActive)
      .flatMap(({ governorates: codes, fee }) => codes.map((governorate) => ({ governorate, fee })))
      .sort((a, b) => a.governorate.localeCompare(b.governorate));
    return ok({ governorates });
  }),
  ...catalogHandlers,
  ...cartHandlers,
  ...checkoutHandlers,
  ...catalogAdminHandlers,
  ...adminHandlers,
  ...couponAdminHandlers,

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
      return ok({ user: publicUser(user), token: issueToken(db, user) }, { status: 201 });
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
    ok({ addresses: authenticate(request, db, { roles: ['customer'] }).addresses }),
  ),

  handle('post', '/users/me/addresses', async ({ request, db }) => {
    const user = authenticate(request, db, { roles: ['customer'] });
    const fields = await readBody(request, createAddressRequestSchema);
    if (user.addresses.length >= 10) throw new Failure(409, 'You can save at most 10 addresses');
    const address = { _id: newId(), ...fields, isDefault: user.addresses.length === 0 };
    user.addresses.push(address);
    return ok({ address }, { status: 201 });
  }),

  handle('patch', '/users/me/addresses/:addressId', async ({ request, params, db }) => {
    const user = authenticate(request, db, { roles: ['customer'] });
    const { isDefault, ...fields } = await readBody(request, updateAddressRequestSchema);
    const address = findAddress(user, params.addressId);
    mergePatch(address, fields);
    if (isDefault) for (const item of user.addresses) item.isDefault = item === address;
    return ok({ address });
  }),

  handle('delete', '/users/me/addresses/:addressId', ({ request, params, db }) => {
    const user = authenticate(request, db, { roles: ['customer'] });
    const address = findAddress(user, params.addressId);
    user.addresses = user.addresses.filter((item) => item !== address);
    if (address.isDefault && user.addresses.length > 0) user.addresses[0].isDefault = true;
    return ok({ addresses: user.addresses });
  }),
];
