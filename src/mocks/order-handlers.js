import { z } from 'zod';
import {
  Failure,
  newestFirst,
  objectId,
  ok,
  omit,
  pageOf,
  pagination,
  readBody,
  readParams,
  readQuery,
} from './core';
import { cancel, makeOrder } from './order-data';

// The customer's order endpoints: placing one as the backend does it (P5-T01),
// the rest, which it does not have yet (P5-T04 and P5-T05), from its documents. Like manage-order-, return- and
// report-handlers.js, they run in two places, and `store` holds what is
// different: on the demo data (checkout-handlers.js), and beside the real API
// (real-api-parts.js).
//
// store:
// - identify(info, roles): who is asking, or a 401 or 403;
// - price(info, user, body): { quote, address };
// - place(info, user): the order that the real API made, or null to make it here;
// - placed(info, user, order), cancelled(info, actor, order): stock and coupon;
// - record(info, entry): one entry in the audit log;
// - findOrder(info, id): a customer's own order that is not in `info.db`;
// - allOrders(info), allProducts(info): what the reports read.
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

const publicOrder = (order) => omit(order, 'userId', 'customer', 'paymentConfirmedBy');

export function orderHandlers(handle, store) {
  const handleOwn = (method, path, resolve) =>
    handle(method, path, async (info) => {
      const user = await store.identify(info, ['customer']);
      if (!info.params.id) return resolve({ ...info, user });
      const { id } = readParams(info.params, 'id');
      const order = info.db.orders.find((item) => item._id === id && item.userId === user._id);
      if (!order) throw new Failure(404, 'Order not found');
      return resolve({ ...info, user, order });
    });

  return [
    handleOwn('post', '/orders', async (info) => {
      const { user, db, request } = info;
      const placed = await store.place?.(info, user);
      if (placed) {
        db.orders.push(placed);
        return ok({ order: publicOrder(placed) }, { status: 201 });
      }
      const { expectedTotal, ...body } = await readBody(request, placeOrderSchema);
      const { quote, address } = await store.price(info, user, body);
      if (expectedTotal !== quote.total) {
        throw new Failure(409, 'The total of your order has changed', [{ total: quote.total }]);
      }
      const order = makeOrder({ user, address, quote });
      await store.placed(info, user, order);
      db.orders.push(order);
      return ok({ order: publicOrder(order) }, { status: 201 });
    }),

    handleOwn('get', '/users/me/orders', ({ user, db, request }) => {
      const { status, ...query } = readQuery(request, listOrdersSchema);
      const found = newestFirst(db.orders).filter(
        (order) => order.userId === user._id && (!status || order.status === status),
      );
      const { items, meta } = pageOf(found, query);
      return ok({ orders: items.map(publicOrder) }, { meta });
    }),

    handleOwn('get', '/users/me/orders/:id', ({ order }) => ok({ order: publicOrder(order) })),

    handleOwn('post', '/users/me/orders/:id/cancel', async (info) => {
      const { user, order, request } = info;
      const { reason } = await readBody(request, cancelSchema);
      if (!['pending', 'accepted'].includes(order.status)) {
        throw new Failure(409, `This order cannot be cancelled; it is ${order.status}`);
      }
      cancel(order, { by: user._id, byRole: 'customer', reason });
      await store.cancelled(info, user, order);
      return ok({ order: publicOrder(order) });
    }),
  ];
}
