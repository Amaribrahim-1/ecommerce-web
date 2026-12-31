import { useState } from 'react';
import { quoteChanges } from './quote-changes';

// Notices that the same request now costs something else: a price or a fee was
// changed while the page was open. A new address or coupon is not a surprise,
// so it starts again. Returns { from, to, details } or null.
export function useTotalChange(requestKey, quote) {
  const [seen, setSeen] = useState({ requestKey, quote, change: null });

  if (quote !== undefined && (seen.requestKey !== requestKey || seen.quote !== quote)) {
    const before = seen.requestKey === requestKey ? seen.quote : undefined;
    let change = before ? seen.change : null;
    if (before && before.total !== quote.total) {
      change = { from: before.total, to: quote.total, details: quoteChanges(before, quote) };
    }
    setSeen({ requestKey, quote, change });
  }
  return seen.requestKey === requestKey ? seen.change : null;
}
