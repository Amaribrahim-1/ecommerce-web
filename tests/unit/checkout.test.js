import { describe, expect, it } from 'vitest';
import { quoteChanges } from '@/features/checkout/quote-changes';

// Money is written with a no-break space, which is awkward in a test.
const changes = (before, after) =>
  quoteChanges(before, after).map((text) => text.replaceAll('\u00a0', ' '));

const shirt = { variantId: 'a', title: 'Shirt', size: 'm', unitPrice: 45000, quantity: 1 };
const tote = { variantId: 'b', title: 'Tote', unitPrice: 20000, quantity: 2 };
const quote = { items: [shirt], shippingFee: 5000, discount: 0, coupon: null };

describe('what changed between two quotes', () => {
  it('is nothing for the same quote', () => {
    expect(changes(quote, quote)).toEqual([]);
  });

  it('names a new price and a new delivery fee, with the old ones', () => {
    const after = { ...quote, items: [{ ...shirt, unitPrice: 50000 }], shippingFee: 0 };
    expect(changes(quote, after)).toEqual([
      'Shirt, Size M: EGP 450 → EGP 500 each',
      'Delivery: EGP 50 → Free',
    ]);
  });

  it('names lines that came, went or changed their quantity', () => {
    const after = { ...quote, items: [{ ...shirt, quantity: 2 }, tote] };
    expect(changes(quote, after)).toEqual([
      'Shirt, Size M: quantity 1 → 2',
      'Tote: added, 2 × EGP 200',
    ]);
    expect(changes(after, quote)).toEqual([
      'Shirt, Size M: quantity 2 → 1',
      'Tote: no longer in your order, was 2 × EGP 200',
    ]);
  });

  it('names the coupon whose discount changed', () => {
    const before = { ...quote, discount: 4500, coupon: { code: 'SAVE10' } };
    expect(changes(before, { ...before, discount: 2000 })).toEqual([
      'Discount, SAVE10: EGP 45 → EGP 20',
    ]);
  });
});
