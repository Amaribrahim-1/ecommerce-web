import { variantLabel } from '@/features/catalog/variants';

// What a request is about. The staff also need the SKU.
export function ReturnItems({ items, showSku = false }) {
  return (
    <ul className="text-sm">
      {items.map((item) => (
        <li key={item.variantId} className="[overflow-wrap:anywhere]">
          {[`${item.quantity} × ${item.title}`, variantLabel(item), showSku && item.sku]
            .filter(Boolean)
            .join(', ')}
        </li>
      ))}
    </ul>
  );
}
