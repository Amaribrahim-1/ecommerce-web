import { describe, expect, test } from 'vitest';
import { isUncertain, readProblem } from '@/features/checkout/problems';
import { canCancel, itemsSummary, paymentText, timelineOf } from '@/features/orders/status';
import { ApiError } from '@/lib/api-error';

const refusal = (status, message, details) => new ApiError({ status, message, details });

// The sentences are the backend's own (checkout, coupons and shipping services).
describe('why checkout refused', () => {
  test('each reason goes to its own place on the page', () => {
    const lines = [{ variantId: 'v1', issue: 'insufficient_stock', availableQuantity: 1 }];
    const cases = [
      [409, 'Some items in your cart cannot be bought right now', lines, { type: 'lines', lines }],
      [409, 'Your cart is empty', undefined, { type: 'empty' }],
      [
        409,
        'We do not deliver to south_sinai yet',
        undefined,
        { type: 'delivery', message: 'We do not deliver to South Sinai yet.' },
      ],
    ];
    for (const [status, message, details, expected] of cases) {
      expect(readProblem(refusal(status, message, details)), message).toEqual(expected);
    }
    expect(readProblem(refusal(404, 'Address not found')).type).toBe('address');
    expect(readProblem(null)).toBeNull();
  });

  test('each coupon reason has its own text', () => {
    const texts = [
      [404, 'This coupon code does not exist'],
      [409, 'This coupon is not active'],
      [409, 'This coupon has not started yet'],
      [409, 'This coupon has expired'],
      [409, 'This coupon has reached its usage limit'],
      [409, 'This coupon needs a subtotal of at least 500.00 EGP'],
      [409, 'This coupon is only for new customers'],
    ].map(([status, message]) => {
      const problem = readProblem(refusal(status, message));
      expect(problem.type, message).toBe('coupon');
      return problem.message;
    });
    expect(new Set(texts).size).toBe(texts.length);
    expect(texts[5]).toBe('This coupon needs items worth EGP 500 or more.');
    // An unknown reason is shown as the API wrote it.
    expect(texts[6]).toBe('This coupon is only for new customers');
  });

  test('a coupon code that is refused as a field is a coupon problem too', () => {
    const details = [{ location: 'body', path: 'couponCode', message: 'Too long' }];
    expect(readProblem(refusal(400, 'Invalid request data.', details))).toEqual({
      type: 'coupon',
      message: 'Too long',
    });
  });

  test('without an answer the order may exist', () => {
    expect(isUncertain(refusal(0, ''))).toBe(true);
    expect(isUncertain(refusal(500, ''))).toBe(true);
    expect(isUncertain(refusal(409, 'x'))).toBe(false);
  });
});

describe('an order', () => {
  const at = (hour) => `2026-07-01T0${hour}:00:00.000Z`;
  const history = (...statuses) => statuses.map((status, index) => ({ status, at: at(index) }));
  const states = (order) => timelineOf(order).map(({ status, state }) => `${status}:${state}`);

  test('the timeline shows what is done, where it is and what is left', () => {
    const order = {
      status: 'shipped',
      paymentStatus: 'pending',
      total: 12000,
      shipment: { carrier: 'Bosta', trackingNote: 'Calls first.' },
      statusHistory: history('pending', 'accepted', 'packing', 'shipped'),
    };
    expect(states(order)).toEqual([
      'pending:done',
      'accepted:done',
      'packing:done',
      'shipped:now',
      'delivered:next',
    ]);
    const shipped = timelineOf(order)[3];
    expect(shipped.at).toBe(at(3));
    expect(shipped.texts).toEqual([
      'With Bosta. Calls first.',
      'Have EGP 120 ready in cash for the courier.',
    ]);
  });

  test('a cancelled order stops there and says who did it', () => {
    const order = {
      status: 'cancelled',
      statusHistory: history('pending', 'accepted', 'cancelled'),
      cancellation: { cancelledByRole: 'admin', reason: 'Torn seam' },
    };
    expect(states(order)).toEqual(['pending:done', 'accepted:done', 'cancelled:cancelled']);
    expect(timelineOf(order).at(-1).texts).toEqual(['We cancelled it. Reason: Torn seam']);
    order.cancellation = { cancelledByRole: 'customer' };
    expect(timelineOf(order).at(-1).texts).toEqual(['You cancelled it.']);
  });

  test('cancel, payment and summary', () => {
    const cancellable = [
      'pending',
      'accepted',
      'packing',
      'shipped',
      'delivered',
      'cancelled',
    ].filter((status) => canCancel({ status }));
    expect(cancellable).toEqual(['pending', 'accepted']);
    expect(paymentText({ paymentStatus: 'pending', total: 5050 })).toMatch(/EGP 50\.50 to pay/);
    expect(paymentText({ paymentStatus: 'voided' })).toMatch(/Nothing to pay/);
    expect(itemsSummary({ firstItemTitle: 'Shirt', itemCount: 1 })).toBe('Shirt');
    expect(itemsSummary({ firstItemTitle: 'Shirt', itemCount: 3 })).toBe('Shirt and 2 more');
  });
});
