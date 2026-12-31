import { describe, expect, test } from 'vitest';
import {
  couponDates,
  couponSchema,
  couponState,
  toChanges,
  toCreateRequest,
  toFormValues,
} from '@/features/coupons/coupon';
import { stepsOf } from '@/features/manage-orders/actions';
import { readFilters, searchProblem, toApiParams } from '@/features/manage-orders/filters';
import { presets, readSalesRange } from '@/features/reports/ranges';
import {
  chosenItems,
  returnableItems,
  returnRefusal,
  returnSchema,
} from '@/features/returns/return-form';
import { refundAmountText } from '@/features/returns/status';
import { ApiError } from '@/lib/api-error';
import { addDays, cairoDayOf } from '@/lib/format';

const today = '2026-07-10';

describe('coupons', () => {
  const coupon = {
    code: 'SAVE10',
    type: 'percent',
    value: 10,
    minSubtotal: 0,
    startsAt: '2026-06-30T21:00:00.000Z',
    expiresAt: '2026-07-31T21:00:00.000Z',
    usedCount: 0,
    isActive: true,
  };
  const messages = (values, options = {}) => {
    const result = couponSchema({ today, ...options }).safeParse({
      ...toFormValues(coupon),
      ...values,
    });
    return result.success
      ? {}
      : Object.fromEntries(result.error.issues.map((issue) => [issue.path[0], issue.message]));
  };

  test('the state follows the same limits as the API', () => {
    const at = (iso, changes) => couponState({ ...coupon, ...changes }, Date.parse(iso));
    expect(at('2026-06-30T20:59:59Z')).toBe('scheduled');
    expect(at('2026-06-30T21:00:00Z')).toBe('active');
    expect(at('2026-07-31T21:00:00Z')).toBe('expired');
    expect(at('2026-07-01T00:00:00Z', { isActive: false })).toBe('stopped');
    expect(at('2026-07-01T00:00:00Z', { usageLimit: 3, usedCount: 3 })).toBe('used-up');
  });

  test('days in Cairo become moments, with the whole last day in', () => {
    const request = toCreateRequest(
      couponSchema({ today }).parse({
        ...toFormValues(null, today),
        code: 'eid50',
        type: 'fixed',
        value: '50.5',
        // Left over from before the kind was changed.
        maxDiscount: 'x',
        firstDay: '2026-07-10',
        lastDay: '2026-07-12',
      }),
    );
    expect(request).toEqual({
      code: 'EID50',
      type: 'fixed',
      value: 5050,
      minSubtotal: 0,
      startsAt: '2026-07-09T21:00:00.000Z',
      expiresAt: '2026-07-12T21:00:00.000Z',
    });
  });

  test('an edit sends only what changed, and never moves an hour set elsewhere', () => {
    const odd = { ...coupon, maxDiscount: 5000, expiresAt: '2026-07-31T15:30:00.000Z' };
    const opened = toFormValues(odd);
    expect(opened.lastDay).toBe('2026-07-31');
    expect(toChanges(odd, opened)).toEqual({});
    expect(toChanges(odd, { ...opened, maxDiscount: '', usageLimit: '20' })).toEqual({
      maxDiscount: null,
      usageLimit: 20,
    });
    expect(toChanges(odd, { ...opened, lastDay: '2026-08-01' })).toEqual({
      expiresAt: '2026-08-01T21:00:00.000Z',
    });
    expect(couponDates(coupon)).toBe('1 July 2026 to 31 July 2026');
    expect(couponDates(odd)).toBe('1 July 2026 to 31 Jul 2026, 18:30');
  });

  test('mistakes are caught before the request', () => {
    expect(messages({})).toEqual({});
    expect(messages({ value: '101' })).toHaveProperty('value');
    expect(messages({ type: 'fixed', value: '0' })).toHaveProperty('value');
    expect(messages({ maxDiscount: '0' })).toHaveProperty('maxDiscount');
    expect(messages({ lastDay: '2026-06-01' }).lastDay).toMatch(/before the first/);
    expect(messages({ lastDay: '2026-07-09' }).lastDay).toMatch(/over/);
    const used = { ...coupon, usedCount: 4 };
    expect(messages({ usageLimit: '3' }, { coupon: used })).toHaveProperty('usageLimit');
    // An expired coupon can still be edited without touching its last day.
    const expired = { ...coupon, expiresAt: '2026-07-05T21:00:00.000Z' };
    expect(messages({ lastDay: '2026-07-05' }, { coupon: expired })).toEqual({});
  });
});

describe('the order queue', () => {
  const params = (search) => toApiParams(readFilters(new URLSearchParams(search)));

  test('a view is a status, a payment and an order', () => {
    expect(params('')).toMatchObject({
      status: 'pending,accepted,packing,shipped',
      sort: 'createdAt',
      page: 1,
    });
    expect(params('view=unpaid')).toMatchObject({ status: 'delivered', paymentStatus: 'pending' });
    expect(params('view=all').status).toBeUndefined();
    expect(params('view=hack')).toEqual(params(''));
  });

  test('one box searches both numbers and emails', () => {
    expect(params('search=dina@demo.test').email).toBe('dina@demo.test');
    expect(params('search=ORD-1')).toMatchObject({ orderNumber: 'ORD-1' });
    expect(params('search=ORD-1')).not.toHaveProperty('email');
  });

  test('what the API would refuse is explained in the box and dropped from a link', () => {
    for (const search of ['dina@', '@demo.test', 'ORD-20260701-9F3A61C2X']) {
      expect(searchProblem(search), search).toBeTruthy();
      expect(params(`search=${search}`)).toEqual(params(''));
    }
    expect(searchProblem('dina@demo.test')).toBeNull();
    expect(searchProblem('ORD-20260701-9F3A61C2')).toBeNull();
  });

  test('buttons are only what the API allows', () => {
    expect(stepsOf({ allowedActions: ['shipped', 'cancelled'] })).toEqual({
      next: 'shipped',
      canCancel: true,
    });
    expect(stepsOf({ allowedActions: ['teleport'] })).toEqual({
      next: undefined,
      canCancel: false,
    });
    expect(stepsOf({}).next).toBeUndefined();
  });
});

test('the days of the sales report always make a range', () => {
  const range = (search) => readSalesRange(new URLSearchParams(search), today);
  expect(range('')).toEqual({ from: '2026-06-11', to: today });
  expect(range('from=2026-07-01')).toEqual({ from: '2026-07-01', to: today });
  expect(range('from=2026-09-01')).toEqual({ from: '2026-09-01', to: '2026-09-01' });
  expect(range('to=2026-01-30')).toEqual({ from: '2026-01-01', to: '2026-01-30' });
  expect(presets(today).map(({ from }) => from)).toEqual([
    '2026-07-04',
    '2026-06-11',
    '2026-07-01',
    '2026-01-01',
  ]);
  expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
  expect(cairoDayOf('2026-07-09T21:30:00Z')).toBe('2026-07-10');
});

test('a return holds only the chosen items', () => {
  const items = [{ variantId: 'a' }, { variantId: 'b' }];
  const { quantities } = returnSchema.parse({ quantities: ['0', '2'], reason: 'Torn' });
  expect(chosenItems(items, quantities)).toEqual([{ variantId: 'b', quantity: 2 }]);
  expect(returnSchema.safeParse({ quantities: ['0', '0'], reason: 'Torn' }).success).toBe(false);
  const refusal = (status, message) => returnRefusal(new ApiError({ status, message }));
  expect(refusal(409, 'The return window has closed')).toMatch(/time to return/);
  expect(refusal(409, 'Something new')).toBe('Something new');
  expect(refusal(500, '')).toBeNull();
});

test('units that were returned are not offered again, unless the return was refused', () => {
  const items = [
    { variantId: 'a', quantity: 3 },
    { variantId: 'b', quantity: 1 },
  ];
  const request = (status, variantId) => ({ status, items: [{ variantId, quantity: 1 }] });
  const left = returnableItems(items, [
    request('received', 'a'),
    request('rejected', 'a'),
    request('requested', 'b'),
  ]);
  expect(left).toEqual([{ variantId: 'a', quantity: 2 }]);
});

test('the refund amount is shown when there is one to speak of', () => {
  const text = (status, refundStatus, refundAmount) =>
    refundAmountText({ status, refundStatus, refundAmount });
  expect(text('requested', 'not_required', 62000)).toMatch(/^Refund: EGP.620, without/);
  expect(text('received', 'refunded_manually', 62000)).toMatch(/^Refunded: /);
  expect(text('rejected', 'not_required', 62000)).toBeNull();
  // A request from before the API kept the amount.
  expect(text('received', 'pending', undefined)).toBeNull();
});
