import { z } from 'zod';
import { authenticate, Failure, handle, ok, readBody } from './core';

// Follows the backend's cart module.
const MAX_QUANTITY = 10;
const MAX_LINES = 50;

const quantitySchema = z
  .int({ error: 'Quantity must be a whole number' })
  .min(1, { error: 'Quantity must be at least 1' })
  .max(MAX_QUANTITY, { error: `Quantity must be at most ${MAX_QUANTITY}` });
const updateItemSchema = z.object({ quantity: quantitySchema });
const addItemSchema = updateItemSchema.extend({ variantId: z.string() });

// A variant with its product, and whether it can be bought at all.
export function findVariant(db, variantId) {
  const product = db.products.find(({ variants }) => variants.some(({ _id }) => _id === variantId));
  const variant = product?.variants.find(({ _id }) => _id === variantId);
  const category = db.categories.find(({ _id }) => _id === product?.categoryId);
  return {
    variant,
    product,
    isSold: Boolean(variant?.isActive && product.isActive && category?.isActive),
  };
}

function checkStock({ stock }, quantity) {
  if (quantity <= stock) return;
  throw new Failure(409, stock === 0 ? 'This item is out of stock' : `Only ${stock} left in stock`);
}

export function readCart(db, userId) {
  const items = (db.carts[userId] ?? []).map(({ variantId, quantity }) => {
    const { variant, product, isSold } = findVariant(db, variantId);
    let issue = null;
    if (!isSold) issue = 'unavailable';
    else if (quantity > variant.stock) issue = 'insufficient_stock';
    return {
      variantId,
      title: product?.title ?? null,
      slug: product?.slug ?? null,
      image: product?.images?.[0],
      sku: variant?.sku ?? null,
      size: variant?.size ?? null,
      color: variant?.color ?? null,
      unitPrice: variant?.price ?? null,
      quantity,
      lineTotal: variant ? variant.price * quantity : null,
      issue,
      availableQuantity: issue === 'insufficient_stock' ? variant.stock : null,
    };
  });
  const subtotal = items.reduce((sum, item) => (item.issue ? sum : sum + item.lineTotal), 0);
  return { items, subtotal };
}

// Every cart endpoint answers with the whole cart.
const handleCart = (method, path, change) =>
  handle(method, path, async (info) => {
    const { request, db } = info;
    const user = authenticate(request, db, { roles: ['customer'] });
    const lines = db.carts[user._id] ?? [];
    const line = lines.find(({ variantId }) => variantId === info.params.variantId);
    if (info.params.variantId && !line) throw new Failure(404, 'Item not found in your cart');
    db.carts[user._id] = (await change?.({ ...info, lines, line })) ?? lines;
    return ok({ cart: readCart(db, user._id) });
  });

export const cartHandlers = [
  handleCart('get', '/cart'),
  handleCart('delete', '/cart', () => []),

  handleCart('post', '/cart/items', async ({ request, db, lines }) => {
    const { variantId, quantity } = await readBody(request, addItemSchema);
    const { variant, isSold } = findVariant(db, variantId);
    if (!isSold) throw new Failure(404, 'Variant not found');
    const line = lines.find((item) => item.variantId === variantId);
    const newQuantity = (line?.quantity ?? 0) + quantity;
    if (newQuantity > MAX_QUANTITY) {
      throw new Failure(409, `You can have at most ${MAX_QUANTITY} of this item in your cart`);
    }
    checkStock(variant, newQuantity);
    if (!line && lines.length >= MAX_LINES) {
      throw new Failure(409, `Your cart can have at most ${MAX_LINES} different items`);
    }
    if (!line) return [...lines, { variantId, quantity }];
    line.quantity = newQuantity;
    return lines;
  }),

  handleCart('patch', '/cart/items/:variantId', async ({ request, db, line }) => {
    const { quantity } = await readBody(request, updateItemSchema);
    const { variant, isSold } = findVariant(db, line.variantId);
    if (!isSold) throw new Failure(409, 'This item is no longer available');
    checkStock(variant, quantity);
    line.quantity = quantity;
  }),

  handleCart('delete', '/cart/items/:variantId', ({ lines, line }) =>
    lines.filter((item) => item !== line),
  ),
];
