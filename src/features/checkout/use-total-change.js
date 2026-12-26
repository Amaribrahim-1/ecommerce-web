import { useState } from 'react';

// Notices that the same request now costs something else: a price or a fee was
// changed while the page was open. A new address or coupon is not a surprise,
// so it starts again. Returns { from, to } or null.
export function useTotalChange(requestKey, total) {
  const [seen, setSeen] = useState({ requestKey, total, change: null });

  if (total !== undefined && (seen.requestKey !== requestKey || seen.total !== total)) {
    const isSurprise = seen.requestKey === requestKey && seen.total !== undefined;
    setSeen({ requestKey, total, change: isSurprise ? { from: seen.total, to: total } : null });
  }
  return seen.requestKey === requestKey ? seen.change : null;
}
