import { STATUS_LABELS } from '@/features/orders/status';
import { cairoDay, cairoDayOf } from '@/lib/format';
import { omit } from './core';
import { newId } from './ids';

// An order as the backend's docs/design/data-model.md describes it.
const DAY = 24 * 60 * 60_000;

function orderNumber(createdAt) {
  const ending = crypto.randomUUID().slice(0, 8).toUpperCase();
  return `ORD-${cairoDayOf(createdAt).replaceAll('-', '')}-${ending}`;
}

// Everything is a copy: later changes to the catalog, the address or the coupon
// must not reach an order that was already placed.
export function makeOrder({ user, address, quote, createdAt = new Date().toISOString() }) {
  const { recipientName, phone, governorate, city, street, building, apartment, notes } = address;
  const { items, subtotal, discount, shippingFee, total, currency, coupon } = quote;
  return {
    _id: newId(),
    orderNumber: orderNumber(createdAt),
    userId: user._id,
    customer: { _id: user._id, name: user.name, email: user.email, phone: user.phone },
    items: items.map(
      ({ variantId, productId, sku, title, size, color, unitPrice, quantity, lineTotal }) => ({
        variantId,
        productId,
        sku,
        title,
        size,
        color,
        unitPrice,
        quantity,
        lineTotal,
      }),
    ),
    shippingAddress: {
      recipientName,
      phone,
      governorate,
      city,
      street,
      building,
      apartment,
      notes,
    },
    subtotal,
    discount,
    shippingFee,
    total,
    currency,
    coupon: coupon ?? null,
    status: 'pending',
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    statusHistory: [{ status: 'pending', at: createdAt, by: user._id, byRole: 'customer' }],
    createdAt,
    updatedAt: createdAt,
  };
}

const PAYMENT_LABELS = {
  pending: 'Payment due on delivery',
  paid: 'Paid',
  voided: 'Not charged (order cancelled)',
};

// The three shapes of an order that the API gives: a row of a list, the whole
// order for its customer, and the whole order for the staff.
export const toOrderSummary = (order) => ({
  _id: order._id,
  orderNumber: order.orderNumber,
  createdAt: order.createdAt,
  status: order.status,
  statusLabel: STATUS_LABELS[order.status],
  firstItemTitle: order.items[0].title,
  itemCount: order.items.length,
  total: order.total,
});

export const toStaffOrderSummary = (order, { _id, name }) => ({
  ...toOrderSummary(order),
  paymentStatus: order.paymentStatus,
  paymentStatusLabel: PAYMENT_LABELS[order.paymentStatus],
  customer: { _id, name },
  governorate: order.shippingAddress.governorate,
});

const RETURN_WINDOW_DAYS = 14;

// The last moment a return can be asked for. undefined before delivery.
export function returnableUntil({ shipment }) {
  if (!shipment?.deliveredAt) return undefined;
  return new Date(Date.parse(shipment.deliveredAt) + RETURN_WINDOW_DAYS * DAY).toISOString();
}

export const toStaffOrder = (order, customer) => ({
  ...omit(order, 'userId', 'updatedAt'),
  returnableUntil: returnableUntil(order),
  statusLabel: STATUS_LABELS[order.status],
  paymentStatusLabel: PAYMENT_LABELS[order.paymentStatus],
  statusHistory: order.statusHistory.map((entry) => ({
    ...entry,
    statusLabel: STATUS_LABELS[entry.status],
  })),
  customer,
});

// Without the ids of the staff.
export function toCustomerOrder(order) {
  const { statusHistory, cancellation, ...rest } = toStaffOrder(order);
  return {
    ...omit(rest, 'customer', 'paymentConfirmedBy'),
    statusHistory: statusHistory.map((entry) => omit(entry, 'by')),
    ...(cancellation && { cancellation: omit(cancellation, 'cancelledBy') }),
  };
}

const NEXT = { pending: 'accepted', accepted: 'packing', packing: 'shipped', shipped: 'delivered' };

export const nextStatus = (order) => NEXT[order.status];

// The staff's side of an order, one step on. The caller checks that there is one.
export function moveOn(order, { at = new Date().toISOString(), by, byRole, ...shipment }) {
  const status = nextStatus(order);
  Object.assign(order, { status, updatedAt: at });
  order.statusHistory.push({ status, at, by, byRole });
  if (status === 'shipped') order.shipment = { ...shipment, shippedAt: at };
  if (status === 'delivered') order.shipment = { ...order.shipment, deliveredAt: at };
}

export function markPaid(order, { by, at = new Date().toISOString() }) {
  Object.assign(order, {
    paymentStatus: 'paid',
    paidAt: at,
    paymentConfirmedBy: by,
    updatedAt: at,
  });
}

export function cancel(order, { by, byRole, reason, at = new Date().toISOString() }) {
  Object.assign(order, { status: 'cancelled', paymentStatus: 'voided', updatedAt: at });
  order.cancellation = { cancelledAt: at, cancelledBy: by, cancelledByRole: byRole, reason };
  order.statusHistory.push({ status: 'cancelled', at, by, byRole });
}

// One coupon for each answer that a code can get.
export function seedCoupons() {
  const inDays = (days) => cairoDay(cairoDayOf(Date.now() + days * DAY)).start;
  const coupon = (code, type, value, fields) => ({
    _id: newId(),
    code,
    type,
    value,
    minSubtotal: 0,
    startsAt: inDays(-30),
    expiresAt: inDays(365),
    usedCount: 0,
    isActive: true,
    createdAt: inDays(-40),
    ...fields,
  });
  return [
    coupon('SAVE10', 'percent', 10, { maxDiscount: 20000 }),
    coupon('WELCOME50', 'fixed', 5000),
    coupon('BIG200', 'fixed', 20000, { minSubtotal: 500000 }),
    coupon('SUMMER', 'percent', 20, { startsAt: inDays(-90), expiresAt: inDays(-1) }),
    coupon('SOON', 'percent', 15, { startsAt: inDays(200) }),
    coupon('FIRST100', 'percent', 25, { usageLimit: 100, usedCount: 100 }),
    coupon('STOPPED', 'percent', 5, { isActive: false }),
  ];
}

const ORDER_OPERATOR = 'order_operator';

// Orders that one customer already placed. A plan is [days ago, steps that the
// staff moved it on, [[sku, quantity]], { cancelledBy, reason, paid }].
function ordersOf({ users, products }, email, plans) {
  const user = users.find((item) => item.email === email);
  const operator = users.find(({ role }) => role === ORDER_OPERATOR);
  const address = user?.addresses[0];
  if (!address) return [];

  const lineOf = ([sku, quantity]) => {
    for (const product of products) {
      const variant = product.variants.find((item) => item.sku === sku);
      if (!variant) continue;
      return {
        variantId: variant._id,
        productId: product._id,
        sku,
        title: product.title,
        size: variant.size ?? null,
        color: variant.color ?? null,
        unitPrice: variant.price,
        quantity,
        lineTotal: variant.price * quantity,
      };
    }
    return null;
  };

  return plans.flatMap(([daysAgo, steps, skus, { cancelledBy, reason, paid } = {}]) => {
    const at = (hours) => new Date(Date.now() - daysAgo * DAY + hours * 60 * 60_000).toISOString();
    const items = skus.map(lineOf).filter(Boolean);
    if (items.length === 0) return [];
    const subtotal = items.reduce((sum, { lineTotal }) => sum + lineTotal, 0);
    const quote = { items, subtotal, discount: 0, shippingFee: 5000, currency: 'EGP' };
    const order = makeOrder({
      user,
      address,
      quote: { ...quote, total: subtotal + quote.shippingFee },
      createdAt: at(0),
    });
    const by = operator?._id ?? null;
    for (let step = 1; step <= steps; step += 1) {
      const shipment = { carrier: 'Bosta', trackingNote: 'The courier calls before coming.' };
      moveOn(order, {
        at: at(step * 7),
        by,
        byRole: ORDER_OPERATOR,
        ...(step === 3 && shipment),
      });
    }
    if (cancelledBy) {
      const who = cancelledBy === 'customer' ? user._id : by;
      cancel(order, { by: who, byRole: cancelledBy, reason, at: at(steps * 7 + 2) });
    }
    if (paid) markPaid(order, { by, at: at(steps * 7 + 3) });
    return [order];
  });
}

// Mona's earlier orders: one in every status.
export const seedOrders = (db) =>
  ordersOf(db, 'customer@demo.test', [
    [60, 4, [['DKN-CHK-BLUE-M', 1]], { paid: true }],
    [41, 0, [['DKN-SCF-NAVY', 1]], { cancelledBy: 'customer' }],
    [
      33,
      2,
      [['DKN-LIN-BEIGE-S', 1]],
      { cancelledBy: ORDER_OPERATOR, reason: 'The last one had a torn seam. We are sorry.' },
    ],
    [
      9,
      4,
      [
        ['DKN-SCF-GREY', 2],
        ['DKN-TOT-SAND', 1],
      ],
    ],
    [
      2,
      3,
      [
        ['DKN-CHK-BLUE-M', 2],
        ['DKN-SCF-GREY', 1],
        ['DKN-TOT-SAND', 1],
      ],
    ],
    [1, 2, [['DKN-LIN-BEIGE-S', 1]]],
    [0.4, 1, [['DKN-TOT-SAND', 1]]],
  ]);

const SHOPPERS = [
  ['Dina Samy', 'dina@demo.test', '01023456789', 'giza', 'Dokki', 'Tahrir Street', '7'],
  ['Tarek Aziz', 'tarek@demo.test', '01123456789', 'alexandria', 'Smouha', 'Fawzy Moaz', '22'],
];

// Two more customers, so that the staff's queue is not one person's, and two
// returns: one to answer and one that is finished.
export function seedStaffWork(db) {
  const mona = db.users.find(({ email }) => email === 'customer@demo.test');
  for (const [name, email, phone, governorate, city, street, building] of SHOPPERS) {
    if (!mona || db.users.some((user) => user.email === email)) continue;
    const address = { _id: newId(), label: 'Home', recipientName: name, phone, isDefault: true };
    db.users.push({
      ...mona,
      _id: newId(),
      name,
      email,
      phone,
      addresses: [{ ...address, governorate, city, street, building }],
    });
  }
  const dina = ordersOf(db, 'dina@demo.test', [
    [20, 4, [['DKN-CHK-BLUE-M', 1]], { paid: true }],
    [6, 4, [['DKN-SCF-GREY', 2]], { paid: true }],
    [0.9, 0, [['DKN-LIN-BEIGE-S', 2]]],
    [0.1, 0, [['DKN-CHK-BLUE-M', 1]]],
  ]);
  const tarek = ordersOf(db, 'tarek@demo.test', [
    [12, 4, [['DKN-TOT-SAND', 2]], { paid: true }],
    [3, 3, [['DKN-SCF-GREY', 1]]],
    [0.5, 0, [['DKN-TOT-SAND', 1]]],
  ]);
  db.orders.push(...dina, ...tarek);

  const at = (days) => new Date(Date.now() - days * DAY).toISOString();
  db.returnRequests = [];
  if (tarek[0]) {
    const finished = makeReturn(tarek[0], {
      items: [{ variantId: tarek[0].items[0].variantId, quantity: 1 }],
      reason: 'The strap is shorter than I expected.',
      createdAt: at(8),
    });
    for (const [status, days] of [
      ['approved', 7.5],
      ['received', 5],
    ]) {
      finished.statusHistory.push({ status, at: at(days), by: null, byRole: ORDER_OPERATOR });
    }
    Object.assign(finished, {
      status: 'received',
      refundStatus: 'refunded_manually',
      restocked: true,
    });
    db.returnRequests.push(finished);
  }
  if (dina[1]) {
    db.returnRequests.push(
      makeReturn(dina[1], {
        items: [{ variantId: dina[1].items[0].variantId, quantity: 1 }],
        reason: 'One of the two has a hole near the edge.',
        createdAt: at(1),
      }),
    );
  }
}

// `items` has ids and quantities; the rest is copied from the order.
export function makeReturn(order, { items, reason, createdAt = new Date().toISOString() }) {
  // The price of the items less their share of the discount, without delivery.
  const value = items.reduce(
    (sum, { variantId, quantity }) =>
      sum + order.items.find((it) => it.variantId === variantId).unitPrice * quantity,
    0,
  );
  return {
    _id: newId(),
    orderId: order._id,
    orderNumber: order.orderNumber,
    userId: order.userId,
    customer: order.customer,
    items: items.map(({ variantId, quantity }) => {
      const { sku, title, size, color } = order.items.find((it) => it.variantId === variantId);
      return { variantId, sku, title, size, color, quantity };
    }),
    reason,
    refundAmount: Math.floor((value * (order.subtotal - order.discount)) / order.subtotal),
    status: 'requested',
    refundStatus: 'not_required',
    statusHistory: [{ status: 'requested', at: createdAt, by: order.userId, byRole: 'customer' }],
    createdAt,
    updatedAt: createdAt,
  };
}
