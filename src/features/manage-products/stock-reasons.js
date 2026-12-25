// The API takes a signed change (+20, -3) and a reason. People think "3 are
// damaged", so the sign comes from the reason. Only a correction can go both ways.
export const STOCK_REASONS = {
  initial_stock: { label: 'First stock', direction: 'in' },
  restock: { label: 'New units arrived', direction: 'in' },
  damaged: { label: 'Units are damaged', direction: 'out' },
  lost: { label: 'Units are lost', direction: 'out' },
  correction: { label: 'The count was wrong' },
};

export function stockChange({ reason, direction, units }) {
  return (STOCK_REASONS[reason].direction ?? direction) === 'in' ? units : -units;
}
