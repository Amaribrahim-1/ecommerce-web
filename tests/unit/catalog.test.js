import { expect, test } from 'vitest';
import { describeIssue } from '@/features/cart/line-texts';
import { productsPath, readFilters, toApiParams, toSearch } from '@/features/catalog/filters';
import { choose, findVariant, optionState, readSelection } from '@/features/catalog/variants';

const read = (search) => readFilters(new URLSearchParams(search));

test('filters survive the trip through the URL', () => {
  const search =
    '?q=check+shirt&category=mens-shirts&minPrice=100&maxPrice=700&inStock=true&sort=-price&page=2';
  expect(toSearch(read(search))).toBe(search);
  expect(productsPath()).toBe('/products');
  // Defaults stay out of the link.
  expect(toSearch(read('?sort=newest&page=1&inStock=false'))).toBe('');
  expect(toSearch(read('?q=shirt&sort=newest'))).toBe('?q=shirt&sort=newest');
});

test('a broken link never becomes a request the API refuses', () => {
  expect(read('?sort=password&page=-2&minPrice=abc&maxPrice=0&category=A%20B&q=%20%20')).toEqual({
    q: '',
    category: '',
    minPrice: null,
    maxPrice: null,
    inStock: false,
    sort: 'newest',
    page: 1,
  });
  expect(read('?sort=relevance').sort).toBe('newest');
  expect(read('?sort=constructor').sort).toBe('newest');
  expect(read('?minPrice=900&maxPrice=100')).toMatchObject({ minPrice: 100, maxPrice: 900 });
  expect(read(`?q=${'a'.repeat(300)}`).q).toHaveLength(100);
});

test('the API gets piasters', () => {
  expect(toApiParams(read('?minPrice=100&inStock=true'))).toMatchObject({
    minPrice: 10000,
    maxPrice: null,
    inStock: true,
    page: 1,
  });
});

const variants = [
  { _id: '1', color: 'red', size: 's', price: 1, inStock: true },
  { _id: '2', color: 'red', size: 'm', price: 1, inStock: false },
  { _id: '3', color: 'green', size: 'm', price: 1, inStock: true },
];
const select = (search, list = variants) => readSelection(list, new URLSearchParams(search));

test('variant choice', () => {
  expect(select('')).toEqual({ color: null, size: null });
  expect(select('color=red&size=xxl')).toEqual({ color: 'red', size: null });
  // Not a variant of this product, although both values exist.
  expect(select('color=green&size=s')).toEqual({ color: 'green', size: null });
  expect(findVariant(variants, select('color=green&size=m'))._id).toBe('3');

  const red = select('color=red');
  expect(optionState(variants, red, 'size', 's')).toBe('available');
  expect(optionState(variants, red, 'size', 'm')).toBe('sold-out');
  expect(optionState(variants, select('size=s'), 'color', 'green')).toBe('not-made');
  expect(choose(variants, { color: 'red', size: 's' }, 'color', 'green')).toEqual({
    color: 'green',
    size: null,
  });
});

test('a product with one variant needs no choice', () => {
  const only = [{ _id: '9', price: 1, inStock: true }];
  expect(findVariant(only, select('', only))._id).toBe('9');
});

test('cart problems say how to fix them', () => {
  const line = { quantity: 3, issue: 'insufficient_stock' };
  expect(describeIssue({ ...line, availableQuantity: 1 })).toMatchObject({
    title: 'Only 1 left',
    fixQuantity: 1,
  });
  expect(describeIssue({ ...line, availableQuantity: 0 })).toMatchObject({ title: 'Out of stock' });
  expect(describeIssue({ ...line, availableQuantity: 0 }).fixQuantity).toBeUndefined();
  expect(describeIssue({ issue: 'unavailable' }).title).toBe('No longer sold');
  expect(describeIssue({ issue: 'something_new' })).not.toBeNull();
  expect(describeIssue({ issue: null })).toBeNull();
});
