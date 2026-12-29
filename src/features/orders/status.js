import { formatDateTime, formatMoney } from '@/lib/format';

// Codes and labels from the backend's docs/design/order-state-machine.md.
export const STATUS_LABELS = {
  pending: 'Awaiting confirmation',
  accepted: 'Confirmed',
  packing: 'Being prepared',
  shipped: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export const PAYMENT_LABELS = {
  pending: 'Payment due on delivery',
  paid: 'Paid',
  voided: 'Nothing to pay',
};

const JOURNEY = ['pending', 'accepted', 'packing', 'shipped', 'delivered'];

export const statusLabel = (status) => STATUS_LABELS[status] ?? status;

// Only decides whether the button is shown. The API checks the status again.
export const canCancel = ({ status }) => status === 'pending' || status === 'accepted';

const isDue = ({ paymentStatus }) => paymentStatus === 'pending';

// What the timeline says beside a step, to the customer and to the staff.
const CUSTOMER_TEXTS = {
  now: {
    pending: () => 'We are checking your order. You can still cancel it.',
    accepted: () => 'We will start packing soon. You can still cancel it.',
    packing: () => 'We are packing your items.',
    shipped: (order) =>
      isDue(order) ? `Have ${formatMoney(order.total)} ready in cash for the courier.` : null,
  },
  cancelled: { customer: 'You cancelled it.', staff: 'We cancelled it.' },
};
export const STAFF_TEXTS = {
  now: {
    pending: () => 'The customer can still cancel it.',
    accepted: () => 'The customer can still cancel it.',
    packing: () => 'Only staff can cancel it now.',
    shipped: () => 'It cannot be cancelled any more.',
    delivered: (order) => (isDue(order) ? 'The cash is not confirmed yet.' : null),
  },
  cancelled: { customer: 'The customer cancelled it.', staff: 'Staff cancelled it.' },
};

function shippedText({ shipment }) {
  return [shipment?.carrier && `With ${shipment.carrier}.`, shipment?.trackingNote]
    .filter(Boolean)
    .join(' ');
}

function cancelledText({ cancellation }, { customer, staff }) {
  const who = cancellation?.cancelledByRole === 'customer' ? customer : staff;
  return [who, cancellation?.reason && `Reason: ${cancellation.reason}`].filter(Boolean).join(' ');
}

// The steps to draw: what happened, where the order is now, and what is left. A
// cancelled order stops where it was cancelled.
export function timelineOf(order, texts = CUSTOMER_TEXTS) {
  const timeOf = (status) => order.statusHistory?.find((entry) => entry.status === status)?.at;
  const step = (status, state, lines = []) => ({
    status,
    state,
    label: statusLabel(status),
    at: state === 'next' ? null : (timeOf(status) ?? null),
    texts: lines.filter(Boolean),
  });

  if (order.status === 'cancelled') {
    return [
      ...JOURNEY.filter(timeOf).map((status) => step(status, 'done')),
      step('cancelled', 'cancelled', [cancelledText(order, texts.cancelled)]),
    ];
  }
  const now = JOURNEY.indexOf(order.status);
  return JOURNEY.map((status, index) => {
    if (index > now) return step(status, 'next');
    return step(status, index < now ? 'done' : 'now', [
      status === 'shipped' && shippedText(order),
      index === now && texts.now[status]?.(order),
    ]);
  });
}

export function paymentText({ status, paymentStatus, paidAt, total }) {
  if (paymentStatus === 'paid') {
    return paidAt ? `Paid in cash on ${formatDateTime(paidAt)}.` : 'Paid in cash.';
  }
  if (paymentStatus === 'voided') return 'Nothing to pay. The order was cancelled.';
  if (status === 'delivered') {
    return `Cash on delivery. The store has not confirmed the ${formatMoney(total)} yet.`;
  }
  return `Cash on delivery. ${formatMoney(total)} to pay the courier.`;
}

// A row of an order list has no items, only the first title and how many
// different products there are.
export const itemsSummary = ({ firstItemTitle, itemCount }) =>
  itemCount > 1 ? `${firstItemTitle} and ${itemCount - 1} more` : firstItemTitle;
