import { findVariant, readCart } from './cart-handlers';
import { authenticate, Failure, handle, ok, readBody } from './core';
import { recordAudit } from './db';
import { manageOrderHandlers } from './manage-order-handlers';
import { orderHandlers, quoteSchema } from './order-handlers';
import { lowStockHandlers, salesHandlers } from './report-handlers';
import { returnHandlers } from './return-handlers';

// Follows the backend's checkout module, and everything that comes after it, on
// the demo data.
function findCoupon(db, code) {
  const coupon = db.coupons.find((item) => item.code === code.toUpperCase());
  if (!coupon) throw new Failure(404, 'This coupon code does not exist');
  return coupon;
}

function ensureCouponUsable(coupon, subtotal) {
  const now = Date.now();
  const refuse = (message) => {
    throw new Failure(409, message);
  };
  if (!coupon.isActive) refuse('This coupon is not active');
  if (now < Date.parse(coupon.startsAt)) refuse('This coupon has not started yet');
  if (now >= Date.parse(coupon.expiresAt)) refuse('This coupon has expired');
  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
    refuse('This coupon has reached its usage limit');
  }
  if (subtotal < coupon.minSubtotal) {
    const pounds = (coupon.minSubtotal / 100).toFixed(2);
    refuse(`This coupon needs a subtotal of at least ${pounds} EGP`);
  }
}

function discountOf(coupon, subtotal) {
  if (!coupon) return 0;
  const discount =
    coupon.type === 'percent'
      ? Math.min(Math.round((subtotal * coupon.value) / 100), coupon.maxDiscount ?? Infinity)
      : coupon.value;
  return Math.min(discount, subtotal);
}

function priceCart(db, user, { addressId, couponCode }) {
  const address = user.addresses.find(({ _id }) => _id === addressId);
  if (!address) throw new Failure(404, 'Address not found');
  const zone = db.shippingZones.find(
    ({ isActive, governorates }) => isActive && governorates.includes(address.governorate),
  );
  if (!zone) throw new Failure(409, `We do not deliver to ${address.governorate} yet`);

  const { items, subtotal } = readCart(db, user._id);
  if (items.length === 0) throw new Failure(409, 'Your cart is empty');
  const refused = items.filter(({ issue }) => issue);
  if (refused.length > 0) {
    throw new Failure(
      409,
      'Some items in your cart cannot be bought right now',
      refused.map(({ variantId, issue, availableQuantity }) => ({
        variantId,
        issue,
        availableQuantity,
      })),
    );
  }

  const coupon = couponCode ? findCoupon(db, couponCode) : null;
  if (coupon) ensureCouponUsable(coupon, subtotal);
  const discount = discountOf(coupon, subtotal);
  const quote = {
    items,
    subtotal,
    coupon: coupon && {
      couponId: coupon._id,
      code: coupon.code,
      type: coupon.type,
      value: coupon.value,
    },
    discount,
    shippingFee: zone.fee,
    total: subtotal - discount + zone.fee,
    currency: 'EGP',
  };
  return { quote, address };
}

// Takes the units out of the stock (direction -1) or puts them back (+1).
function moveStock(db, actor, order, direction, reason) {
  for (const { variantId, quantity } of order.items) {
    const { variant } = findVariant(db, variantId);
    if (!variant) continue;
    const change = direction * quantity;
    variant.stock += change;
    recordAudit(db, {
      actor,
      action: 'variant.stock_adjusted',
      entityType: 'Variant',
      entityId: variantId,
      before: { stock: variant.stock - change },
      after: { stock: variant.stock },
      reason,
      meta: { change, orderId: order._id },
    });
  }
}

function countUse(db, order, change) {
  const coupon = db.coupons.find(({ code }) => code === order.coupon?.code);
  if (coupon) coupon.usedCount += change;
}

const asRole = ({ request, db }, roles) => authenticate(request, db, { roles });

// The demo data as the shared handlers need it (see order-handlers.js).
const demoStore = {
  identify: asRole,
  price: ({ db }, user, body) => priceCart(db, user, body),
  placed: ({ db }, user, order) => {
    moveStock(db, user, order, -1, 'order_placed');
    countUse(db, order, 1);
    db.carts[user._id] = [];
  },
  cancelled: ({ db }, actor, order) => {
    moveStock(db, actor, order, 1, 'order_cancelled');
    countUse(db, order, -1);
  },
  restock: ({ db }, actor, { orderId, items }) =>
    moveStock(db, actor, { _id: orderId, items }, 1, 'return_received'),
  record: ({ db }, entry) => recordAudit(db, entry),
  findOrder: ({ db }, id, user) =>
    db.orders.find((order) => order._id === id && order.userId === user._id),
  allOrders: ({ db }) => db.orders,
  allProducts: ({ db }) => db.products,
};

export const checkoutHandlers = [
  handle('post', '/checkout/quote', async (info) => {
    const user = asRole(info, ['customer']);
    const body = await readBody(info.request, quoteSchema);
    return ok({ quote: priceCart(info.db, user, body).quote });
  }),

  ...[orderHandlers, manageOrderHandlers, returnHandlers, salesHandlers, lowStockHandlers].flatMap(
    (handlersOf) => handlersOf(handle, demoStore),
  ),
];
