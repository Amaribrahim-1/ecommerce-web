// What staff can do with an order, from the backend's order-state-machine.md. The
// API sends the names that are allowed now (`allowedActions`), and only those
// become buttons. `done` is what the message says after it.
export const STEPS = {
  accepted: { label: 'Confirm order', done: 'is confirmed' },
  packing: { label: 'Start packing', done: 'is being packed' },
  shipped: { label: 'Ship order', done: 'is with the courier' },
  delivered: { label: 'Mark as delivered', done: 'is delivered' },
  paid: { label: 'Confirm cash', done: 'is paid' },
  cancelled: { label: 'Cancel order', done: 'is cancelled' },
};

export function stepsOf({ allowedActions = [] }) {
  const known = allowedActions.filter((action) => action in STEPS);
  return {
    next: known.find((action) => action !== 'cancelled'),
    canCancel: known.includes('cancelled'),
  };
}
