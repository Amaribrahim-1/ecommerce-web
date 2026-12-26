import { newId } from './ids';

// An order as the backend's docs/design/data-model.md describes it.
const DAY = 24 * 60 * 60_000;
const NUMBER_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function orderNumber(createdAt) {
  const values = crypto.getRandomValues(new Uint8Array(6));
  const ending = Array.from(values, (value) => NUMBER_LETTERS[value % NUMBER_LETTERS.length]);
  return `ORD-${createdAt.slice(0, 10).replaceAll('-', '')}-${ending.join('')}`;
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

const NEXT = { pending: 'accepted', accepted: 'packing', packing: 'shipped', shipped: 'delivered' };

// The staff's side of an order, one step on. Returns false at the end of the road.
export function moveOn(order, { at = new Date().toISOString(), by = null } = {}) {
  const status = NEXT[order.status];
  if (!status) return false;
  Object.assign(order, { status, updatedAt: at });
  order.statusHistory.push({ status, at, by, byRole: 'order_operator' });
  if (status === 'shipped') {
    order.shipment = { carrier: 'Bosta', trackingNote: 'The courier calls before coming.' };
    order.shipment.shippedAt = at;
  }
  if (status === 'delivered') order.shipment.deliveredAt = at;
  return true;
}

export function cancel(order, { by, byRole, reason, at = new Date().toISOString() }) {
  Object.assign(order, { status: 'cancelled', paymentStatus: 'voided', updatedAt: at });
  order.cancellation = { cancelledAt: at, cancelledBy: by, cancelledByRole: byRole, reason };
  order.statusHistory.push({ status: 'cancelled', at, by, byRole });
}

// One coupon for each answer that a code can get.
export function seedCoupons() {
  const inDays = (days) => new Date(Date.now() + days * DAY).toISOString();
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

// Mona's earlier orders: one in every status.
export function seedOrders({ users, products }) {
  const user = users.find(({ email }) => email === 'customer@demo.test');
  const operator = users.find(({ role }) => role === 'order_operator');
  const address = user?.addresses[0];
  if (!address) return [];

  const lineOf = (sku, quantity) => {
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
  // `steps`: how many times the staff moved it on.
  const order = (daysAgo, steps, skus, { cancelledBy, reason, paid } = {}) => {
    const at = (hours) => new Date(Date.now() - daysAgo * DAY + hours * 60 * 60_000).toISOString();
    const items = skus.map(([sku, quantity]) => lineOf(sku, quantity)).filter(Boolean);
    if (items.length === 0) return null;
    const subtotal = items.reduce((sum, { lineTotal }) => sum + lineTotal, 0);
    const quote = { items, subtotal, discount: 0, shippingFee: 5000, currency: 'EGP' };
    const made = makeOrder({
      user,
      address,
      quote: { ...quote, total: subtotal + quote.shippingFee },
      createdAt: at(0),
    });
    for (let step = 1; step <= steps; step += 1) {
      moveOn(made, { at: at(step * 7), by: operator?._id ?? null });
    }
    if (cancelledBy) {
      const by = cancelledBy === 'customer' ? user._id : (operator?._id ?? null);
      cancel(made, { by, byRole: cancelledBy, reason, at: at(steps * 7 + 2) });
    }
    if (paid) Object.assign(made, { paymentStatus: 'paid', paidAt: at(steps * 7 + 3) });
    return made;
  };

  return [
    order(60, 4, [['DKN-CHK-BLUE-M', 1]], { paid: true }),
    order(41, 0, [['DKN-SCF-NAVY', 1]], { cancelledBy: 'customer' }),
    order(33, 2, [['DKN-LIN-BEIGE-S', 1]], {
      cancelledBy: 'order_operator',
      reason: 'The last one had a torn seam. We are sorry.',
    }),
    order(9, 4, [
      ['DKN-SCF-GREY', 2],
      ['DKN-TOT-SAND', 1],
    ]),
    order(2, 3, [
      ['DKN-CHK-BLUE-M', 2],
      ['DKN-SCF-GREY', 1],
      ['DKN-TOT-SAND', 1],
    ]),
    order(1, 2, [['DKN-LIN-BEIGE-S', 1]]),
    order(0.4, 1, [['DKN-TOT-SAND', 1]]),
  ].filter(Boolean);
}
