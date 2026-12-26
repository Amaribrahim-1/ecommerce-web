import { z } from 'zod';
import { requiredText } from '@/lib/validation';

// One quantity for each line of the order, in the same order. 0: keep it.
export const returnSchema = z.object({
  quantities: z
    .array(z.string().transform(Number))
    .refine((quantities) => quantities.some((quantity) => quantity > 0), {
      error: 'Choose at least one item to return',
    }),
  reason: requiredText('Reason', 500),
});

export const chosenItems = (items, quantities) =>
  items
    .map(({ variantId }, index) => ({ variantId, quantity: quantities[index] }))
    .filter(({ quantity }) => quantity > 0);

// The API sentence decides what went wrong: a 409 has no code (docs/api-gaps.md).
export function returnRefusal({ status, message }) {
  if (status !== 409) return null;
  if (/window/i.test(message)) return 'The time to return this order is over.';
  if (/open return request/i.test(message)) {
    return 'You already asked to return items from this order. Close this window to see it.';
  }
  return message;
}
