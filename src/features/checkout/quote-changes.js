import { lineName } from '@/features/cart/line-texts';
import { formatMoney } from '@/lib/format';

const fee = (amount) => (amount === 0 ? 'Free' : formatMoney(amount));
const units = ({ quantity, unitPrice }) => `${quantity} × ${formatMoney(unitPrice)}`;

function lineChanges(before, after) {
  const old = new Map(before.map((line) => [line.variantId, line]));
  const changed = after.flatMap((line) => {
    const was = old.get(line.variantId);
    old.delete(line.variantId);
    const name = lineName(line);
    if (!was) return [`${name}: added, ${units(line)}`];
    return [
      was.unitPrice !== line.unitPrice &&
        `${name}: ${formatMoney(was.unitPrice)} → ${formatMoney(line.unitPrice)} each`,
      was.quantity !== line.quantity && `${name}: quantity ${was.quantity} → ${line.quantity}`,
    ].filter(Boolean);
  });
  const gone = [...old.values()].map(
    (line) => `${lineName(line)}: no longer in your order, was ${units(line)}`,
  );
  return [...changed, ...gone];
}

// What is different between the quote that was on the screen and the new one,
// one sentence each. It only compares amounts that the server worked out.
export function quoteChanges(before, after) {
  const changes = lineChanges(before.items, after.items);
  if (before.shippingFee !== after.shippingFee) {
    changes.push(`Delivery: ${fee(before.shippingFee)} → ${fee(after.shippingFee)}`);
  }
  if (before.discount !== after.discount) {
    const code = (after.coupon ?? before.coupon)?.code;
    const label = code ? `Discount, ${code}` : 'Discount';
    changes.push(`${label}: ${formatMoney(before.discount)} → ${formatMoney(after.discount)}`);
  }
  return changes;
}
