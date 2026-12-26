import { z } from 'zod';
import {
  Failure,
  moment,
  newestFirst,
  ok,
  omit,
  pageOf,
  pagination,
  readBody,
  readParams,
  readQuery,
} from './core';
import { cancel, markPaid, moveOn, nextStatus } from './order-data';
import { reasonText, STATUSES } from './order-handlers';

// The staff's order endpoints (P6-T01 to P6-T04), a guess: see docs/api-gaps.md.
const statusList = z
  .string()
  .transform((text) => text.split(','))
  .pipe(z.array(z.enum(STATUSES, { error: 'Invalid status' })))
  .optional();
const listSchema = z
  .object({
    ...pagination,
    status: statusList,
    paymentStatus: z.enum(['pending', 'paid', 'voided']).optional(),
    orderNumber: z.string().trim().max(40).optional(),
    email: z.string().trim().toLowerCase().max(254).optional(),
    from: moment('from'),
    to: moment('to'),
    sort: z.enum(['createdAt', '-createdAt']).default('createdAt'),
  })
  .refine(({ from, to }) => !from || !to || Date.parse(from) <= Date.parse(to), {
    error: 'from must not be after to',
    path: ['from'],
  });
const shortText = (label, max) =>
  z
    .string()
    .trim()
    .max(max, { error: `${label} must be at most ${max} characters long` })
    .optional()
    .transform((text) => text || undefined);
const statusSchema = z.object({
  status: z.enum(STATUSES, { error: 'Invalid status' }),
  carrier: shortText('Carrier', 100),
  trackingNote: shortText('Tracking note', 500),
});
const cancelSchema = z.object({ reason: reasonText.min(1, { error: 'Reason is required' }) });

const CANCELLABLE = ['pending', 'accepted', 'packing'];

const isUnpaid = ({ status, paymentStatus }) =>
  status === 'delivered' && paymentStatus === 'pending';

// The next status, "cancelled" or "paid": what the API would do now if asked.
const allowedActions = (order) =>
  [
    nextStatus(order),
    isUnpaid(order) && 'paid',
    CANCELLABLE.includes(order.status) && 'cancelled',
  ].filter(Boolean);

// Orders saved by an older demo have no customer in them.
const customerOf = (db, { customer, userId, shippingAddress }) =>
  customer ??
  db.users
    ?.filter(({ _id }) => _id === userId)
    .map(({ _id, name, email, phone }) => ({ _id, name, email, phone }))[0] ?? {
    _id: userId,
    name: shippingAddress.recipientName,
    phone: shippingAddress.phone,
  };

export function manageOrderHandlers(handle, store) {
  const handleStaff = (method, path, resolve) =>
    handle(method, `/admin/orders${path}`, async (info) => {
      const actor = await store.identify(info, ['admin', 'order_operator']);
      const forStaff = (order) => ({
        ...omit(order, 'userId'),
        customer: customerOf(info.db, order),
      });
      if (!info.params.id) return resolve({ ...info, actor, forStaff });
      const { id } = readParams(info.params, 'id');
      const order = info.db.orders.find((item) => item._id === id);
      if (!order) throw new Failure(404, 'Order not found');
      const answer = () =>
        ok({ order: { ...forStaff(order), allowedActions: allowedActions(order) } });
      return resolve({ ...info, actor, order, answer });
    });

  const recordChange = (info, field, before) =>
    store.record(info, {
      actor: info.actor,
      action: field === 'status' ? 'order.status_changed' : 'order.payment_status_changed',
      entityType: 'Order',
      entityId: info.order._id,
      before: { [field]: before },
      after: { [field]: info.order[field] },
    });

  return [
    handleStaff('get', '', ({ request, db, forStaff }) => {
      const { status, paymentStatus, orderNumber, email, from, to, sort, ...query } = readQuery(
        request,
        listSchema,
      );
      const found = newestFirst(db.orders).filter(
        (order) =>
          (!status || status.includes(order.status)) &&
          (!paymentStatus || order.paymentStatus === paymentStatus) &&
          (!orderNumber || order.orderNumber.includes(orderNumber.toUpperCase())) &&
          (!email || customerOf(db, order).email?.includes(email)) &&
          (!from || Date.parse(order.createdAt) >= Date.parse(from)) &&
          (!to || Date.parse(order.createdAt) <= Date.parse(to)),
      );
      const { items, meta } = pageOf(sort === 'createdAt' ? found.toReversed() : found, query);
      return ok({ orders: items.map(forStaff) }, { meta });
    }),

    handleStaff('get', '/:id', ({ answer }) => answer()),

    handleStaff('patch', '/:id/status', async (info) => {
      const { order, actor, request, answer } = info;
      const { status, ...shipment } = await readBody(request, statusSchema);
      if (nextStatus(order) !== status) {
        throw new Failure(409, `This order cannot move to ${status}; it is ${order.status}`);
      }
      const before = order.status;
      moveOn(order, {
        by: actor._id,
        byRole: actor.role,
        ...(status === 'shipped' && shipment),
      });
      recordChange(info, 'status', before);
      return answer();
    }),

    handleStaff('post', '/:id/mark-paid', (info) => {
      const { order, actor, answer } = info;
      if (order.paymentStatus === 'paid') throw new Failure(409, 'This order is already paid');
      if (!isUnpaid(order)) {
        throw new Failure(409, `Only a delivered order can be paid; it is ${order.status}`);
      }
      markPaid(order, { by: actor._id });
      recordChange(info, 'paymentStatus', 'pending');
      return answer();
    }),

    handleStaff('post', '/:id/cancel', async (info) => {
      const { order, actor, request, answer } = info;
      const { reason } = await readBody(request, cancelSchema);
      if (!CANCELLABLE.includes(order.status)) {
        throw new Failure(409, `This order cannot be cancelled; it is ${order.status}`);
      }
      const before = order.status;
      cancel(order, { by: actor._id, byRole: actor.role, reason });
      await store.cancelled(info, actor, order);
      recordChange(info, 'status', before);
      recordChange(info, 'paymentStatus', 'pending');
      return answer();
    }),
  ];
}
