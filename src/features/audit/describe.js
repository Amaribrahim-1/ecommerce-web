import { STOCK_REASONS } from '@/features/manage-products/stock-reasons';
import { PAYMENT_LABELS, statusLabel } from '@/features/orders/status';
import { refundLabel, returnStatusLabel } from '@/features/returns/status';
import { formatDateTime, formatMoney } from '@/lib/format';
import { GOVERNORATES } from '@/lib/governorates';
import { ROLE_LABELS } from '@/lib/roles';

// From AUDIT_ACTIONS in the backend. It adds actions as it grows, so an unknown
// one is still shown, with its own name and raw values.
export const ACTION_LABELS = {
  'product.created': 'Product added',
  'product.deleted': 'Product deleted',
  'variant.created': 'Variant added',
  'variant.price_changed': 'Price changed',
  'variant.stock_adjusted': 'Stock changed',
  'shipping_zone.created': 'Shipping zone added',
  'shipping_zone.fee_changed': 'Delivery fee changed',
  'shipping_zone.deleted': 'Shipping zone deleted',
  'user.role_changed': 'Role changed',
  'user.status_changed': 'Account activated or deactivated',
  'coupon.created': 'Coupon added',
  'coupon.changed': 'Coupon changed',
  'order.status_changed': 'Order moved on',
  'order.payment_status_changed': 'Payment changed',
  'return_request.status_changed': 'Return moved on',
};

// The filter refuses what the API does not know, and it does not have orders and
// returns yet (see docs/api-gaps.md).
const isKnownToApi = (name) => !/^(order|return)/i.test(name);
export const FILTER_ACTIONS = Object.keys(ACTION_LABELS).filter(isKnownToApi);

export const ENTITY_LABELS = {
  Product: 'product',
  Variant: 'variant',
  User: 'account',
  ShippingZone: 'shipping zone',
  Coupon: 'coupon',
  Order: 'order',
  ReturnRequest: 'return',
};
export const FILTER_ENTITIES = Object.keys(ENTITY_LABELS).filter(isKnownToApi);

// Written by orders, so the stock form does not offer them.
const ORDER_REASONS = {
  order_placed: 'Sold in an order',
  order_cancelled: 'The order was cancelled',
};
const reasonLabel = (reason) => STOCK_REASONS[reason]?.label ?? ORDER_REASONS[reason] ?? reason;

const sentenceCase = (text) => text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();

export const actionLabel = (action) =>
  ACTION_LABELS[action] ?? sentenceCase(action.replace(/[._]/g, ' '));

// The end of an id is enough to tell two apart.
const shortId = (id) => `…${String(id).slice(-6)}`;

const count = (number, noun) => `${number} ${noun}${number === 1 ? '' : 's'}`;

const readers = {
  role: ['Role', (role) => ROLE_LABELS[role] ?? role],
  isActive: ['Status', (isActive) => (isActive ? 'Active' : 'Not active')],
  price: ['Price', formatMoney],
  stock: ['Stock', (stock) => count(stock, 'unit')],
  fee: ['Delivery fee', (fee) => (fee === 0 ? 'Free' : formatMoney(fee))],
  governorates: ['Governorates', (codes) => codes.map((it) => GOVERNORATES[it] ?? it).join(', ')],
  // A list, so that the page can break the line between two of them only.
  variants: [
    'Variants',
    (variants) => variants.map(({ sku, price }) => `${sku} at ${formatMoney(price)}`),
  ],
  sku: ['SKU', String],
  code: ['Code', String],
  type: ['Kind', String],
  maxDiscount: ['Largest discount', formatMoney],
  minSubtotal: ['Smallest order', formatMoney],
  usageLimit: ['Uses', String],
  startsAt: ['Starts', formatDateTime],
  expiresAt: ['Ends', formatDateTime],
  paymentStatus: ['Payment', (status) => PAYMENT_LABELS[status] ?? status],
  refundStatus: ['Refund', refundLabel],
};

// Ids and names that the subject line already shows.
const NOT_CHANGES = ['name', 'title', 'slug', 'categoryId', 'productId'];

function readValue(field, value, entry) {
  if (value === undefined || value === null) return null;
  // The value of a coupon is a percentage or an amount: its type says which, and
  // a change of the value alone does not carry the type.
  if (field === 'value') {
    const type = entry.after?.type ?? entry.before?.type;
    if (type === 'percent') return `${value}%`;
    return type === 'fixed' ? formatMoney(value) : String(value);
  }
  if (field === 'status') {
    return entry.entityType === 'ReturnRequest' ? returnStatusLabel(value) : statusLabel(value);
  }
  try {
    const read = readers[field]?.[1];
    if (read) return read(value);
  } catch {
    // Not the shape we know: show it as it is.
  }
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

function changesOf(entry) {
  const { before = {}, after = {} } = entry;
  const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  return fields
    .filter((field) => !NOT_CHANGES.includes(field))
    .map((field) => ({
      label: readers[field]?.[0] ?? sentenceCase(field),
      from: readValue(field, before[field], entry),
      to: readValue(field, after[field], entry),
    }));
}

// `names` maps an id to the name it has now. A deleted document is not in it,
// but the entry of its own creation or deletion still carries its name.
export function subjectOf({ entityType, entityId, before, after }, names) {
  const known = names.get(entityId);
  if (known) return known;
  const own = after ?? before ?? {};
  const name = own.title ?? own.name ?? own.sku ?? own.code;
  return name ?? `${ENTITY_LABELS[entityType] ?? entityType} ${shortId(entityId)}`;
}

export const actorOf = ({ actorId, actorRole }, names) => ({
  name: names.get(actorId) ?? `Account ${shortId(actorId)}`,
  role: ROLE_LABELS[actorRole] ?? actorRole,
});

export function describeEntry(entry, names) {
  const change = entry.meta?.change;
  return {
    title: actionLabel(entry.action),
    subject: subjectOf(entry, names),
    changes: changesOf(entry),
    difference: Number.isInteger(change) ? `${change > 0 ? '+' : ''}${change}` : null,
    reason: entry.reason ? reasonLabel(entry.reason) : null,
    note: entry.note ?? null,
  };
}
