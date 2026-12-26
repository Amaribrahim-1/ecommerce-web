import { variantLabel } from '@/features/catalog/variants';
import { formatMoney } from '@/lib/format';

// The lines of a quote or of a placed order: the API gives both the same shape.
export function OrderLines({ items, showSku = false }) {
  return (
    <ul className="divide-y">
      {items.map((item) => {
        const { variantId, title, unitPrice, quantity, lineTotal } = item;
        return (
          <li key={variantId} className="flex items-start justify-between gap-4 py-3 text-sm">
            <div className="min-w-0">
              <p className="font-medium [overflow-wrap:anywhere]">{title ?? 'Removed product'}</p>
              <p className="text-muted-foreground">{variantLabel(item)}</p>
              {showSku && <p className="text-muted-foreground">{item.sku}</p>}
              <p className="text-muted-foreground tabular-nums">
                {`${quantity} × ${formatMoney(unitPrice)}`}
              </p>
            </div>
            <p className="shrink-0 font-medium tabular-nums">{formatMoney(lineTotal)}</p>
          </li>
        );
      })}
    </ul>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt>{label}</dt>
      <dd className="tabular-nums">{children}</dd>
    </div>
  );
}

// Every amount is the server's; nothing is added up here.
export function OrderTotals({ subtotal, discount, coupon, shippingFee, total }) {
  return (
    <dl className="space-y-2 text-sm">
      <Row label="Subtotal">{formatMoney(subtotal)}</Row>
      {discount > 0 && (
        <Row label={coupon ? `Discount, ${coupon.code}` : 'Discount'}>
          <span className="text-primary">{`− ${formatMoney(discount)}`}</span>
        </Row>
      )}
      <Row label="Delivery">{shippingFee === 0 ? 'Free' : formatMoney(shippingFee)}</Row>
      <div className="flex items-baseline justify-between gap-4 border-t pt-3">
        <dt className="text-base font-medium">Total</dt>
        <dd className="font-heading text-xl font-semibold tabular-nums">{formatMoney(total)}</dd>
      </div>
    </dl>
  );
}
