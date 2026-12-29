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
import { makeReturn } from './order-data';
import { reasonText } from './order-handlers';

// Return requests (P7-T04), a guess: see docs/api-gaps.md. Nothing here touches
// the order, its payment or the stock.
const RETURN_WINDOW_DAYS = 14;
const NEXT = { requested: ['approved', 'rejected'], approved: ['received'] };

const createSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: objectId,
        quantity: z.int({ error: 'Quantity must be a whole number' }).min(1),
      }),
    )
    .min(1, { error: 'Choose at least one item' }),
  reason: reasonText.min(1, { error: 'Reason is required' }),
});
const listSchema = z.object({
  ...pagination,
  status: z.enum(['requested', 'approved', 'rejected', 'received']).optional(),
});
const updateSchema = z
  .object({
    status: z.enum(['approved', 'rejected', 'received']).optional(),
    refundStatus: z.literal('refunded_manually').optional(),
  })
  .refine(({ status, refundStatus }) => Boolean(status) !== Boolean(refundStatus), {
    error: 'Provide status or refundStatus',
  });

const forCustomer = (item) => omit(item, 'userId', 'customer');
const forStaff = (item) => omit(item, 'userId');

function ensureReturnable(order) {
  if (order.status !== 'delivered') {
    throw new Failure(409, 'Only a delivered order can be returned');
  }
  const days = (Date.now() - Date.parse(order.shipment.deliveredAt)) / (24 * 60 * 60_000);
  if (days > RETURN_WINDOW_DAYS) {
    throw new Failure(
      409,
      `The return window has closed; it is ${RETURN_WINDOW_DAYS} days after delivery`,
    );
  }
}

function ensureBought(order, items) {
  const details = items.flatMap(({ variantId, quantity }, index) => {
    const bought = order.items.find((item) => item.variantId === variantId)?.quantity ?? 0;
    if (quantity <= bought) return [];
    const message = bought ? `You bought only ${bought}` : 'This item is not in the order';
    return [{ location: 'body', path: `items.${index}.quantity`, message }];
  });
  if (details.length > 0) throw new Failure(400, 'Invalid request data.', details);
}

export function returnHandlers(handle, store) {
  const asCustomer = (info) => store.identify(info, ['customer']);
  const asStaff = (info) => store.identify(info, ['admin', 'order_operator']);

  return [
    handle('post', '/users/me/orders/:id/return-requests', async (info) => {
      const { db, request } = info;
      const user = await asCustomer(info);
      const { id } = readParams(info.params, 'id');
      // The API's order comes first: a copy in this browser can be old.
      const order =
        (await store.findOrder(info, id)) ??
        db.orders.find((item) => item._id === id && item.userId === user._id);
      if (!order) throw new Failure(404, 'Order not found');
      const body = await readBody(request, createSchema);
      ensureReturnable(order);
      ensureBought(order, body.items);
      const isOpen = ({ orderId, status }) => orderId === id && NEXT[status];
      if (db.returnRequests.some(isOpen)) {
        throw new Failure(409, 'This order already has an open return request');
      }
      const { _id, name, email, phone } = user;
      const customer = { _id, name, email, phone };
      const returnRequest = makeReturn({ ...order, userId: _id, customer }, body);
      db.returnRequests.push(returnRequest);
      return ok({ returnRequest: forCustomer(returnRequest) }, { status: 201 });
    }),

    handle('get', '/users/me/return-requests', async (info) => {
      const user = await asCustomer(info);
      const query = readQuery(info.request, z.object(pagination));
      const own = newestFirst(info.db.returnRequests).filter(({ userId }) => userId === user._id);
      const { items, meta } = pageOf(own, query);
      return ok({ returnRequests: items.map(forCustomer) }, { meta });
    }),

    handle('get', '/admin/return-requests', async (info) => {
      await asStaff(info);
      const { status, ...query } = readQuery(info.request, listSchema);
      const found = newestFirst(info.db.returnRequests).filter(
        (item) => !status || item.status === status,
      );
      const { items, meta } = pageOf(found, query);
      return ok({ returnRequests: items.map(forStaff) }, { meta });
    }),

    handle('patch', '/admin/return-requests/:id', async (info) => {
      const actor = await asStaff(info);
      const { id } = readParams(info.params, 'id');
      const { status, refundStatus } = await readBody(info.request, updateSchema);
      const item = info.db.returnRequests.find(({ _id }) => _id === id);
      if (!item) throw new Failure(404, 'Return request not found');
      const before = { status: item.status, refundStatus: item.refundStatus };
      const at = new Date().toISOString();

      if (status) {
        if (!NEXT[item.status]?.includes(status)) {
          throw new Failure(409, `This request cannot move to ${status}; it is ${item.status}`);
        }
        Object.assign(item, { status, updatedAt: at });
        item.statusHistory.push({ status, at, by: actor._id });
        if (status === 'received') item.refundStatus = 'pending';
      } else {
        if (item.refundStatus !== 'pending') {
          throw new Failure(409, `There is no refund to confirm; it is ${item.refundStatus}`);
        }
        Object.assign(item, { refundStatus, updatedAt: at });
      }

      store.record(info, {
        actor,
        action: 'return_request.status_changed',
        entityType: 'ReturnRequest',
        entityId: item._id,
        before,
        after: { status: item.status, refundStatus: item.refundStatus },
      });
      return ok({ returnRequest: forStaff(item) });
    }),
  ];
}
