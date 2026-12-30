import { z } from 'zod';
import { STATUS_LABELS } from '@/features/orders/status';
import { emailSchema } from '@/lib/validation';
import {
  Failure,
  moment,
  newestFirst,
  objectId,
  ok,
  pageOf,
  pagination,
  readBody,
  readParams,
  readQuery,
} from './core';
import {
  cancel,
  markPaid,
  moveOn,
  nextStatus,
  toStaffOrder,
  toStaffOrderSummary,
} from './order-data';
import { reasonText, refusedStep, STATUSES } from './order-handlers';

// The staff's order endpoints, as the backend has them (P6-T01 to P6-T04).
const statusList = z
  .string()
  .transform((text) => text.split(',').map((status) => status.trim()))
  .pipe(z.array(z.enum(STATUSES, { error: 'Invalid status' })))
  .optional();
const listSchema = z
  .object({
    ...pagination,
    status: statusList,
    paymentStatus: z.enum(['pending', 'paid', 'voided']).optional(),
    orderNumber: z.string().trim().toUpperCase().min(1).max(21).optional(),
    email: emailSchema.optional(),
    customerId: objectId.optional(),
    from: moment('from'),
    to: moment('to'),
    sort: z.enum(['createdAt', '-createdAt']).default('createdAt'),
  })
  .refine(({ from, to }) => !from || !to || Date.parse(from) <= Date.parse(to), {
    error: 'from must not be after to',
    path: ['from'],
  })
  .refine(({ email, customerId }) => !email || !customerId, {
    error: 'Send email or customerId, not both',
    path: ['customerId'],
  });
const shortText = (label, max) =>
  z
    .string()
    .trim()
    .max(max, { error: `${label} must be at most ${max} characters long` })
    .optional()
    .transform((text) => text || undefined);
const shipSchema = z.object({
  carrier: shortText('Carrier', 100),
  trackingNote: shortText('Tracking note', 500),
});
const cancelSchema = z.object({ reason: reasonText.min(1, { error: 'Reason cannot be empty' }) });

// Each step has its own endpoint and starts from one status only.
const STEPS = { accept: 'pending', pack: 'accepted', ship: 'packing', deliver: 'shipped' };
export const CANCELLABLE = ['pending', 'accepted', 'packing'];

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
      if (!info.params.id) return resolve({ ...info, actor });
      const { id } = readParams(info.params, 'id');
      const order = info.db.orders.find((item) => item._id === id);
      if (!order) throw new Failure(404, 'Order not found');
      const answer = () =>
        ok({
          order: {
            ...toStaffOrder(order, customerOf(info.db, order)),
            allowedActions: allowedActions(order),
          },
        });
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
    handleStaff('get', '', ({ request, db }) => {
      const { status, paymentStatus, orderNumber, email, customerId, from, to, sort, ...query } =
        readQuery(request, listSchema);
      const found = newestFirst(db.orders).filter(
        (order) =>
          (!status || status.includes(order.status)) &&
          (!paymentStatus || order.paymentStatus === paymentStatus) &&
          (!orderNumber || order.orderNumber.includes(orderNumber)) &&
          (!email || customerOf(db, order).email === email) &&
          (!customerId || order.userId === customerId) &&
          (!from || Date.parse(order.createdAt) >= Date.parse(from)) &&
          (!to || Date.parse(order.createdAt) <= Date.parse(to)),
      );
      const { items, meta } = pageOf(sort === 'createdAt' ? found.toReversed() : found, query);
      return ok(
        { orders: items.map((order) => toStaffOrderSummary(order, customerOf(db, order))) },
        { meta },
      );
    }),

    handleStaff('get', '/:id', ({ answer }) => answer()),

    ...Object.entries(STEPS).map(([step, from]) =>
      handleStaff('post', `/:id/${step}`, async (info) => {
        const { order, actor, request, answer } = info;
        const shipment = step === 'ship' ? await readBody(request, shipSchema) : {};
        if (order.status !== from) throw refusedStep(order);
        moveOn(order, { by: actor._id, byRole: actor.role, ...shipment });
        recordChange(info, 'status', from);
        return answer();
      }),
    ),

    handleStaff('post', '/:id/mark-paid', (info) => {
      const { order, actor, answer } = info;
      if (order.paymentStatus === 'paid') {
        throw new Failure(409, 'The payment of this order is already confirmed');
      }
      if (!isUnpaid(order)) {
        throw new Failure(
          409,
          `Payment can be confirmed only after delivery; the order status is "${STATUS_LABELS[order.status]}"`,
        );
      }
      markPaid(order, { by: actor._id });
      recordChange(info, 'paymentStatus', 'pending');
      return answer();
    }),

    handleStaff('post', '/:id/cancel', async (info) => {
      const { order, actor, request, answer } = info;
      const { reason } = await readBody(request, cancelSchema);
      if (!CANCELLABLE.includes(order.status)) throw refusedStep(order);
      const before = order.status;
      cancel(order, { by: actor._id, byRole: actor.role, reason });
      await store.cancelled(info, actor, order);
      recordChange(info, 'status', before);
      recordChange(info, 'paymentStatus', 'pending');
      return answer();
    }),
  ];
}
