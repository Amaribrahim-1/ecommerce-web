import { variantLabel } from '@/features/catalog/variants';

export const lineName = ({ title, ...line }) =>
  [title ?? 'Removed product', variantLabel(line)].filter(Boolean).join(', ');

// What is wrong with a cart line and how to fix it. The API sends a code; an
// unknown one still says that the line is not counted.
export function describeIssue({ issue, quantity, availableQuantity }) {
  if (!issue) return null;
  if (issue === 'unavailable') {
    return { title: 'No longer sold', text: 'Remove it to tidy up your cart.' };
  }
  if (issue === 'insufficient_stock' && availableQuantity > 0) {
    return {
      title: `Only ${availableQuantity} left`,
      text: `You asked for ${quantity}. Take ${availableQuantity} instead, or remove it.`,
      fixQuantity: availableQuantity,
    };
  }
  if (issue === 'insufficient_stock') {
    return {
      title: 'Out of stock',
      text: 'Remove it, or leave it here and check again another day.',
    };
  }
  return { title: 'Cannot be ordered right now', text: 'Remove it, or check again later.' };
}
