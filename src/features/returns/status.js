import { formatMoney } from '@/lib/format';

// Codes from ReturnRequest in the backend's docs/design/data-model.md. Where the
// goods are and where the money is are two separate things there, and here.
export const RETURN_LABELS = {
  requested: 'Waiting for an answer',
  approved: 'Approved',
  received: 'Items received',
  rejected: 'Refused',
};

const REFUND_LABELS = {
  not_required: 'No refund',
  pending: 'Refund due',
  refunded_manually: 'Refunded',
};

export const returnStatusLabel = (status) => RETURN_LABELS[status] ?? status;
export const refundLabel = (status) => REFUND_LABELS[status] ?? status;

// One request at a time for an order: the API's rule.
export const isOpen = ({ status }) => status === 'requested' || status === 'approved';

// What the customer should know or do now.
export function returnText({ status, refundStatus }) {
  if (status === 'requested') return 'We are looking at your request.';
  if (status === 'rejected') return 'We cannot take these items back.';
  if (status === 'approved') return 'Keep the items ready. We will contact you to collect them.';
  if (refundStatus === 'refunded_manually') return 'We have your items, and the money is returned.';
  if (refundStatus === 'pending') return 'We have your items. We will contact you about the money.';
  return 'We have your items.';
}

// The money for the returned items, as the server worked it out. null when there
// is none to speak of: refused, or a request made before the API kept it.
export function refundAmountText({ status, refundStatus, refundAmount }) {
  if (status === 'rejected' || typeof refundAmount !== 'number') return null;
  const label = refundStatus === 'refunded_manually' ? 'Refunded' : 'Refund';
  return `${label}: ${formatMoney(refundAmount)}, without the delivery fee.`;
}
