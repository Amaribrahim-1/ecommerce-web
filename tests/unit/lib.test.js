import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { api } from '@/lib/api-client';
import { ApiError, errorMessage } from '@/lib/api-error';
import { formatDateTime, formatMoney } from '@/lib/format';
import { showApiError } from '@/lib/form-errors';
import { pathAfterLogin } from '@/lib/roles';
import { endSession, getSession, getSessionEnding, startSession } from '@/lib/session';
import { passwordSchema } from '@/lib/validation';

const answer = (status, body) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
const user = { _id: 'u1' };

beforeEach(() => vi.stubGlobal('fetch', vi.fn()));
afterEach(() => {
  vi.unstubAllGlobals();
  endSession();
});

test('money and dates', () => {
  expect(formatMoney(125050)).toBe('EGP 1,250.50');
  expect(formatMoney(9900)).toBe('EGP 99');
  // Cairo is UTC+3 in summer.
  expect(formatDateTime('2026-07-01T22:30:00Z')).toBe('2 Jul 2026, 01:30');
});

test('a success is unwrapped and carries the token', async () => {
  startSession({ token: 't1', user });
  fetch.mockResolvedValue(answer(200, { status: 'success', data: [1], meta: { page: 1 } }));
  expect(await api.getPage('/x', { params: { page: 1, q: '', role: undefined } })).toEqual({
    data: [1],
    meta: { page: 1 },
  });
  const [url, options] = fetch.mock.calls[0];
  expect(url.search).toBe('?page=1');
  expect(options.headers.Authorization).toBe('Bearer t1');
});

test('401 ends the session, but not for login or an old token', async () => {
  startSession({ token: 't1', user });
  fetch.mockResolvedValue(answer(401, { status: 'fail', message: 'Expired' }));
  await expect(api.post('/auth/login', {}, { anonymous: true })).rejects.toThrow('Expired');
  expect(getSession()?.token).toBe('t1');

  fetch.mockImplementation(async () => {
    startSession({ token: 't2', user });
    return answer(401, { status: 'fail', message: 'Expired' });
  });
  await expect(api.get('/x')).rejects.toThrow();
  expect(getSession()?.token).toBe('t2');

  fetch.mockImplementation(async () => answer(401, { status: 'fail', message: 'Expired' }));
  await expect(api.get('/x')).rejects.toThrow();
  expect(getSession()).toBeNull();
  expect(getSessionEnding()).toEqual({ type: 'expired', message: 'Expired' });
});

test('every failure becomes an ApiError with a clear message', async () => {
  fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  expect(errorMessage(await api.get('/x').catch((e) => e))).toMatch(/cannot reach/);
  fetch.mockResolvedValueOnce(answer(502, '<html>'));
  expect(errorMessage(await api.get('/x').catch((e) => e))).toMatch(/on our side/);
  expect(errorMessage(new ApiError({ status: 429, message: '' }))).toMatch(/Too many/);
  expect(errorMessage(new ApiError({ status: 403, message: 'Deactivated' }))).toBe('Deactivated');
});

test('field errors go to their inputs and the rest to the form', () => {
  const setError = vi.fn();
  const error = new ApiError({
    status: 400,
    message: 'Invalid request data.',
    details: [
      { location: 'body', path: 'email', message: 'Bad email' },
      { location: 'body', path: 'other', message: 'Bad other' },
    ],
  });
  showApiError(error, { setError, fields: ['email'] });
  expect(setError.mock.calls.map(([name, { message }]) => [name, message])).toEqual([
    ['email', 'Bad email'],
    ['root', 'Bad other'],
  ]);
});

test('login returns to the wanted page only inside the own area', () => {
  const customer = { role: 'customer' };
  const admin = { role: 'admin' };
  expect(pathAfterLogin(customer, '/account')).toBe('/account');
  expect(pathAfterLogin(customer, '/dashboard')).toBe('/');
  expect(pathAfterLogin(admin, '/account')).toBe('/dashboard');
  expect(pathAfterLogin(admin, '/dashboard/profile')).toBe('/dashboard/profile');
});

test('the password limit counts bytes, like bcrypt', () => {
  expect(passwordSchema.safeParse('ب'.repeat(36)).success).toBe(true);
  expect(passwordSchema.safeParse('ب'.repeat(37)).success).toBe(false);
});
