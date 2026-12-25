import { variantLabel } from '@/features/catalog/variants';
import { formatMoney } from '@/lib/format';

export const variantName = (variant) => variantLabel(variant) || 'The only variant';

export const unitsLabel = (count) => `${count} ${count === 1 ? 'unit' : 'units'}`;

export const totalStock = ({ variants }) => variants.reduce((sum, { stock }) => sum + stock, 0);

export function priceRange(variants) {
  if (variants.length === 0) return 'No price yet';
  const prices = variants.map(({ price }) => price);
  const [lowest, highest] = [Math.min(...prices), Math.max(...prices)];
  return lowest === highest
    ? formatMoney(lowest)
    : `${formatMoney(lowest)} to ${formatMoney(highest)}`;
}

// What customers see of a product, and what is in the way. The rule is the
// backend's: the product, its category and at least one variant must be active.
export function storeStatus({ isActive, category, variants }) {
  if (!isActive) {
    return { label: 'Hidden', text: 'You hid this product. Show it to sell it again.' };
  }
  if (!category) {
    return { label: 'No category', text: 'Its category was deleted. Choose another one below.' };
  }
  if (!category.isActive) {
    return {
      label: 'Category hidden',
      text: `Its category, ${category.name}, is hidden. Show the category, or choose another one below.`,
    };
  }
  const onSale = variants.filter((variant) => variant.isActive);
  if (onSale.length === 0) {
    return {
      label: 'Nothing on sale',
      text: 'All its variants are hidden. Show or add at least one.',
    };
  }
  if (onSale.every(({ stock }) => stock === 0)) {
    return {
      label: 'Out of stock',
      isListed: true,
      text: 'Customers see it, but cannot buy it. Add stock to one of its variants.',
    };
  }
  return { label: 'In the store', isListed: true, isBuyable: true, text: 'Customers can buy it.' };
}
