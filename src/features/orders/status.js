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

const JOURNEY = ['pending', 'accepted', 'packing', 'shipped', 'delivered'];

export const statusLabel = (status) => STATUS_LABELS[status] ?? status;

// Only decides whether the button is shown. The API checks the status again.
export const canCancel = ({ status }) => status === 'pending' || status === 'accepted';

const isDue = ({ paymentStatus }) => paymentStatus === 'pending';

const NOW_TEXTS = {
  pending: () => 'We are checking your order. You can still cancel it.',
  accepted: () => 'We will start packing soon. You can still cancel it.',
  packing: () => 'We are packing your items.',
  shipped: (order) =>
    isDue(order) ? `Have ${formatMoney(order.total)} ready in cash for the courier.` : null,
};

function shippedText({ shipment }) {
  return [shipment?.carrier && `With ${shipment.carrier}.`, shipment?.trackingNote]
    .filter(Boolean)
    .join(' ');
}

function cancelledText({ cancellation }) {
  const who =
    cancellation?.cancelledByRole === 'customer' ? 'You cancelled it.' : 'We cancelled it.';
  return [who, cancellation?.reason && `Reason: ${cancellation.reason}`].filter(Boolean).join(' ');
}

// The steps to draw: what happened, where the order is now, and what is left. A
// cancelled order stops where it was cancelled.
export function timelineOf(order) {
  const timeOf = (status) => order.statusHistory?.find((entry) => entry.status === status)?.at;
  const step = (status, state, texts = []) => ({
    status,
    state,
    label: statusLabel(status),
    at: state === 'next' ? null : (timeOf(status) ?? null),
    texts: texts.filter(Boolean),
  });

  if (order.status === 'cancelled') {
    return [
      ...JOURNEY.filter(timeOf).map((status) => step(status, 'done')),
      step('cancelled', 'cancelled', [cancelledText(order)]),
    ];
  }
  const now = JOURNEY.indexOf(order.status);
  return JOURNEY.map((status, index) => {
    if (index > now) return step(status, 'next');
    return step(status, index < now ? 'done' : 'now', [
      status === 'shipped' && shippedText(order),
      index === now && NOW_TEXTS[status]?.(order),
    ]);
  });
}

export function paymentText({ paymentStatus, paidAt, total }) {
  if (paymentStatus === 'paid') {
    return paidAt ? `Paid in cash on ${formatDateTime(paidAt)}.` : 'Paid in cash.';
  }
  if (paymentStatus === 'voided') return 'Nothing to pay. The order was cancelled.';
  return `Cash on delivery. ${formatMoney(total)} to pay the courier.`;
}

export function itemsSummary(items) {
  const [first, ...others] = items;
  const name = first?.title ?? 'Removed product';
  return others.length > 0 ? `${name} and ${others.length} more` : name;
}
