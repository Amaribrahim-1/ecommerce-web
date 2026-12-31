import { z } from 'zod';
import { refundLabel, returnStatusLabel } from '@/features/returns/status';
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
import { makeReturn, returnableUntil } from './order-data';
import { reasonText } from './order-handlers';

// Follows the backend's returns module (P7-T04). Nothing here touches the order or
// its payment; received items go back into stock unless staff say otherwise.
const NEXT = { requested: ['approved', 'rejected'], approved: ['received'] };

const createSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: objectId,
        quantity: z.int({ error: 'Quantity must be a whole number' }).min(1),
      }),
    )
    .min(1, { error: 'Choose at least one item' })
    .refine((items) => new Set(items.map(({ variantId }) => variantId)).size === items.length, {
      error: 'Each item can be listed only once',
    }),
  reason: reasonText.min(1, { error: 'Reason cannot be empty' }),
});
const listSchema = z.object({ ...pagination, orderId: objectId.optional() });
const staffListSchema = z.object({
  ...pagination,
  status: z.enum(['requested', 'approved', 'rejected', 'received']).optional(),
});
const updateSchema = z
  .object({
    status: z.enum(['approved', 'rejected', 'received']).optional(),
    rejectionReason: z
      .string()
      .trim()
      .min(1, { error: 'Rejection reason cannot be empty' })
      .max(500, { error: 'Rejection reason must be at most 500 characters long' })
      .optional(),
    restock: z.boolean({ error: 'restock must be true or false' }).optional(),
    refundStatus: z.literal('refunded_manually').optional(),
  })
  .refine(({ status, refundStatus }) => !status !== !refundStatus, {
    error: 'Send status or refundStatus, one of them',
    path: ['status'],
  })
  .refine(({ status, rejectionReason }) => (status === 'rejected') === Boolean(rejectionReason), {
    error: 'A rejection reason is required to reject a request, and only then',
    path: ['rejectionReason'],
  })
  .refine(({ status, restock }) => status === 'received' || restock === undefined, {
    error: 'restock is only for received items',
    path: ['restock'],
  });

// A request as the API gives it. Only the staff see who did each step, and whether
// the order is paid: for them, `orders` are the orders to look that up in.
function toAnswer(request, { orders } = {}) {
  const forStaff = Boolean(orders);
  const order = orders?.find(({ _id }) => _id === request.orderId);
  return {
    ...omit(request, 'userId', ...(forStaff ? [] : ['customer'])),
    ...(forStaff && { orderPaymentStatus: order?.paymentStatus ?? null }),
    statusLabel: returnStatusLabel(request.status),
    refundStatusLabel: refundLabel(request.refundStatus),
    statusHistory: request.statusHistory.map((entry) => ({
      ...(forStaff ? entry : omit(entry, 'by')),
      statusLabel: returnStatusLabel(entry.status),
    })),
  };
}

function ensureReturnable(order) {
  if (order.status !== 'delivered') {
    throw new Failure(409, 'Only a delivered order can be returned');
  }
  if (Date.now() > Date.parse(returnableUntil(order))) {
    throw new Failure(409, 'The return window of this order has closed');
  }
}

const lineOf = (order, id) => order.items.find((item) => item.variantId === id);

function ensureBought(order, items) {
  const details = items.flatMap(({ variantId, quantity }, index) => {
    const bought = lineOf(order, variantId)?.quantity ?? 0;
    if (quantity <= bought) return [];
    const message = bought ? `You bought only ${bought}` : 'This item is not in the order';
    return [{ location: 'body', path: `items.${index}.quantity`, message }];
  });
  if (details.length > 0) throw new Failure(400, 'Invalid request data.', details);
}

// A refused request frees its units: the items stayed with the customer.
function ensureUnitsLeft(order, items, previous) {
  const taken = previous
    .filter(({ status }) => status !== 'rejected')
    .flatMap((request) => request.items);
  for (const { variantId, quantity } of items) {
    const { title, quantity: bought } = lineOf(order, variantId);
    const returnableQuantity = taken
      .filter((item) => item.variantId === variantId)
      .reduce((left, item) => left - item.quantity, bought);
    if (quantity <= returnableQuantity) continue;
    const message =
      returnableQuantity > 0
        ? `You can return only ${returnableQuantity} more of ${title}`
        : `You already returned all your units of ${title}`;
    throw new Failure(409, message, [{ variantId, returnableQuantity }]);
  }
}

export function returnHandlers(handle, store) {
  const asCustomer = (info) => store.identify(info, ['customer']);
  const asStaff = (info) => store.identify(info, ['admin', 'order_operator']);

  const record = (info, actor, request, field, from, more) =>
    store.record(info, {
      actor,
      action:
        field === 'status'
          ? 'return_request.status_changed'
          : 'return_request.refund_status_changed',
      entityType: 'ReturnRequest',
      entityId: request._id,
      before: { [field]: from },
      after: { [field]: request[field], ...more },
    });

  function move(info, actor, request, { status, rejectionReason, restock = true }) {
    const from = request.status;
    if (!NEXT[from]?.includes(status)) {
      const [to, now] = [returnStatusLabel(status), returnStatusLabel(from)];
      throw new Failure(409, `This request cannot move to "${to}"; it is "${now}"`);
    }
    const at = new Date().toISOString();
    Object.assign(request, { status, updatedAt: at, ...(rejectionReason && { rejectionReason }) });
    request.statusHistory.push({ status, at, by: actor._id, byRole: actor.role });
    record(info, actor, request, 'status', from);
    if (status !== 'received') return;
    Object.assign(request, { refundStatus: 'pending', restocked: restock });
    record(info, actor, request, 'refundStatus', 'not_required');
    if (restock) store.restock(info, actor, request);
  }

  function confirmRefund(info, actor, request) {
    if (request.refundStatus !== 'pending') {
      const now = refundLabel(request.refundStatus);
      throw new Failure(409, `There is no refund to confirm; it is "${now}"`);
    }
    const order = info.db.orders.find(({ _id }) => _id === request.orderId);
    if (order?.paymentStatus !== 'paid') {
      throw new Failure(
        409,
        'The payment of this order is not confirmed yet; mark the order as paid first',
      );
    }
    Object.assign(request, {
      refundStatus: 'refunded_manually',
      updatedAt: new Date().toISOString(),
    });
    record(info, actor, request, 'refundStatus', 'pending', {
      refundAmount: request.refundAmount,
    });
  }

  return [
    handle('post', '/users/me/orders/:id/return-requests', async (info) => {
      const { db, request } = info;
      const user = await asCustomer(info);
      const { id } = readParams(info.params, 'id');
      const body = await readBody(request, createSchema);
      const order = await store.findOrder(info, id, user);
      if (!order) throw new Failure(404, 'Order not found');
      ensureReturnable(order);
      ensureBought(order, body.items);
      const previous = db.returnRequests.filter(({ orderId }) => orderId === id);
      if (previous.some(({ status }) => NEXT[status])) {
        throw new Failure(409, 'This order already has an open return request');
      }
      ensureUnitsLeft(order, body.items, previous);
      const { _id, name, email, phone } = user;
      const customer = { _id, name, email, phone };
      const returnRequest = makeReturn({ ...order, userId: _id, customer }, body);
      db.returnRequests.push(returnRequest);
      return ok({ returnRequest: toAnswer(returnRequest) }, { status: 201 });
    }),

    handle('get', '/users/me/return-requests', async (info) => {
      const user = await asCustomer(info);
      const { orderId, ...query } = readQuery(info.request, listSchema);
      const own = newestFirst(info.db.returnRequests).filter(
        (item) => item.userId === user._id && (!orderId || item.orderId === orderId),
      );
      const { items, meta } = pageOf(own, query);
      return ok({ returnRequests: items.map((item) => toAnswer(item)) }, { meta });
    }),

    handle('get', '/admin/return-requests', async (info) => {
      await asStaff(info);
      const { status, ...query } = readQuery(info.request, staffListSchema);
      const found = newestFirst(info.db.returnRequests).filter(
        (item) => !status || item.status === status,
      );
      const { items, meta } = pageOf(found, query);
      const returnRequests = items.map((item) => toAnswer(item, info.db));
      return ok({ returnRequests }, { meta });
    }),

    handle('patch', '/admin/return-requests/:id', async (info) => {
      const actor = await asStaff(info);
      const { id } = readParams(info.params, 'id');
      const changes = await readBody(info.request, updateSchema);
      const request = info.db.returnRequests.find(({ _id }) => _id === id);
      if (!request) throw new Failure(404, 'Return request not found');
      if (changes.status) move(info, actor, request, changes);
      else confirmRefund(info, actor, request);
      return ok({ returnRequest: toAnswer(request, info.db) });
    }),
  ];
}
