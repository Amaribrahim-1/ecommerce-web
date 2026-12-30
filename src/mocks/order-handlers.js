import { z } from 'zod';
import { STATUS_LABELS } from '@/features/orders/status';
import {
  Failure,
  newestFirst,
  objectId,
  ok,
  pageOf,
  pagination,
  readBody,
  readParams,
  readQuery,
} from './core';
import { cancel, makeOrder, toCustomerOrder, toOrderSummary } from './order-data';

// The customer's order endpoints, as the backend has them (P5-T01, P5-T04 and
// P5-T05). `store` holds what they need from the rest of the demo data
// (checkout-handlers.js). The returns and the reports also run beside the real API
// (real-api-parts.js), with a store that has only the parts marked with *.
//
// store:
// - identify(info, roles) *: who is asking, or a 401 or 403;
// - price(info, user, body): { quote, address };
// - placed(info, user, order), cancelled(info, actor, order): stock and coupon;
// - record(info, entry) *: one entry in the audit log;
// - findOrder(info, id, user) *: one of the customer's own orders;
// - allOrders(info, range), allProducts(info) *: what the reports read. The range
//   may be ignored; the report filters again.
export const reasonText = z
  .string({ error: 'Reason is required' })
  .trim()
  .max(500, { error: 'Reason must be at most 500 characters long' });
export const quoteSchema = z.object({
  addressId: objectId,
  couponCode: z
    .string()
    .trim()
    .max(20, { error: 'Coupon code must be at most 20 characters long' })
    .optional()
    .transform((code) => code || undefined),
});
const placeOrderSchema = quoteSchema.extend({
  expectedTotal: z.int({ error: 'Expected total is required' }),
  paymentMethod: z.literal('cod'),
});
export const STATUSES = ['pending', 'accepted', 'packing', 'shipped', 'delivered', 'cancelled'];
const listOrdersSchema = z.object({ ...pagination, status: z.enum(STATUSES).optional() });
const cancelSchema = z.object({
  reason: reasonText.optional().transform((reason) => reason || undefined),
});

// The answer to a step that the order is not ready for, or has left behind.
export const refusedStep = ({ status }) =>
  new Failure(409, `This step is not allowed now; the order status is "${STATUS_LABELS[status]}"`);

export function orderHandlers(handle, store) {
  const handleOwn = (method, path, resolve) =>
    handle(method, `/users/me/orders${path}`, async (info) => {
      const user = await store.identify(info, ['customer']);
      if (!info.params.id) return resolve({ ...info, user });
      const { id } = readParams(info.params, 'id');
      const order = info.db.orders.find((item) => item._id === id && item.userId === user._id);
      if (!order) throw new Failure(404, 'Order not found');
      return resolve({ ...info, user, order });
    });

  return [
    handle('post', '/orders', async (info) => {
      const { db, request } = info;
      const user = await store.identify(info, ['customer']);
      const { expectedTotal, ...body } = await readBody(request, placeOrderSchema);
      const { quote, address } = await store.price(info, user, body);
      if (expectedTotal !== quote.total) {
        throw new Failure(409, 'The total of your order has changed', [{ total: quote.total }]);
      }
      const order = makeOrder({ user, address, quote });
      await store.placed(info, user, order);
      db.orders.push(order);
      return ok({ order: toCustomerOrder(order) }, { status: 201 });
    }),

    handleOwn('get', '', ({ user, db, request }) => {
      const { status, ...query } = readQuery(request, listOrdersSchema);
      const found = newestFirst(db.orders).filter(
        (order) => order.userId === user._id && (!status || order.status === status),
      );
      const { items, meta } = pageOf(found, query);
      return ok({ orders: items.map(toOrderSummary) }, { meta });
    }),

    handleOwn('get', '/:id', ({ order }) => ok({ order: toCustomerOrder(order) })),

    handleOwn('post', '/:id/cancel', async (info) => {
      const { user, order, request } = info;
      const { reason } = await readBody(request, cancelSchema);
      if (!['pending', 'accepted'].includes(order.status)) throw refusedStep(order);
      cancel(order, { by: user._id, byRole: 'customer', reason });
      await store.cancelled(info, user, order);
      return ok({ order: toCustomerOrder(order) });
    }),
  ];
}
