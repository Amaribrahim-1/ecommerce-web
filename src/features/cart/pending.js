// What the cart looks like while changes are still on their way to the server.
// Only the lines change: every amount stays the server's, and a changed line is
// marked so that its old amounts are not read as new ones. A change that fails
// is simply no longer on its way, so nothing has to be rolled back.

const changes = {
  add(items, { variantId, quantity, line }) {
    if (items.some((item) => item.variantId === variantId)) {
      return items.map((item) =>
        item.variantId === variantId
          ? { ...item, quantity: item.quantity + quantity, isUpdating: true }
          : item,
      );
    }
    // Without the line's details there is nothing to show yet.
    if (!line) return items;
    return [
      ...items,
      {
        ...line,
        variantId,
        quantity,
        lineTotal: null,
        issue: null,
        availableQuantity: null,
        isUpdating: true,
      },
    ];
  },

  set(items, { variantId, quantity }) {
    return items.map((item) => {
      if (item.variantId !== variantId) return item;
      // Asking for no more than what is left settles that problem.
      const isSettled =
        item.issue === 'insufficient_stock' && quantity <= (item.availableQuantity ?? 0);
      return {
        ...item,
        quantity,
        issue: isSettled ? null : item.issue,
        isUpdating: true,
      };
    });
  },

  remove: (items, variantId) => items.filter((item) => item.variantId !== variantId),

  clear: () => [],
};

// `pending` is the changes on their way, oldest first: { kind, variables }.
export function applyPending(cart, pending) {
  if (pending.length === 0) return cart;
  const items = pending.reduce(
    (current, { kind, variables }) => changes[kind](current, variables),
    cart.items,
  );
  return { ...cart, items, isUpdating: true };
}
