import { describe, expect, it } from 'vitest';
import { applyPending } from '../../src/features/cart/pending';

const shirt = { variantId: 'a', quantity: 2, lineTotal: 1000, issue: null };
const dress = {
  variantId: 'b',
  quantity: 3,
  lineTotal: 3000,
  issue: 'insufficient_stock',
  availableQuantity: 1,
};
const cart = { items: [shirt, dress], subtotal: 1000 };

const change = (kind, variables) => ({ kind, variables });
const apply = (...pending) => applyPending(cart, pending);

describe('the cart while changes are on their way', () => {
  it('is the cart itself when nothing is pending', () => {
    expect(applyPending(cart, [])).toBe(cart);
  });

  it('never changes an amount the server worked out', () => {
    const shown = apply(change('set', { variantId: 'a', quantity: 5 }));
    expect(shown.subtotal).toBe(1000);
    expect(shown.items[0]).toEqual({ ...shirt, quantity: 5, isUpdating: true });
    expect(shown.isUpdating).toBe(true);
  });

  it('settles short stock only when no more than what is left is asked for', () => {
    expect(apply(change('set', { variantId: 'b', quantity: 1 })).items[1].issue).toBeNull();
    expect(apply(change('set', { variantId: 'b', quantity: 2 })).items[1].issue).toBe(
      'insufficient_stock',
    );
  });

  it('removes and empties', () => {
    expect(apply(change('remove', 'a')).items).toEqual([dress]);
    expect(apply(change('clear')).items).toEqual([]);
  });

  it('adds to a line, or adds the line when it knows what it is', () => {
    expect(apply(change('add', { variantId: 'a', quantity: 2 })).items[0].quantity).toBe(4);
    expect(apply(change('add', { variantId: 'c', quantity: 1 })).items).toHaveLength(2);
    const added = apply(change('add', { variantId: 'c', quantity: 1, line: { title: 'Tote' } }));
    expect(added.items[2]).toMatchObject({ title: 'Tote', quantity: 1, lineTotal: null });
  });

  it('applies the changes in the order they were made', () => {
    const shown = apply(change('set', { variantId: 'a', quantity: 4 }), change('remove', 'a'));
    expect(shown.items).toEqual([dress]);
  });
});
