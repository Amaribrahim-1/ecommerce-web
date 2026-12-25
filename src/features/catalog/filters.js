// The filters of the product list live in the URL, so a link gives the same
// list to anyone. This file is the only place that knows both sides: the URL
// (prices in whole pounds, as people write them) and the API (piasters).
export const PAGE_SIZE = 12;
export const SEARCH_MAX = 100;

export const SORTS = {
  relevance: 'Best match',
  newest: 'Newest',
  price: 'Price: low to high',
  '-price': 'Price: high to low',
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function readInt(value) {
  const number = /^\d{1,7}$/.test(value ?? '') ? Number(value) : 0;
  return number > 0 ? number : null;
}

// Anyone can edit a URL, so a value the API would refuse is dropped here: a
// broken link still shows products instead of an error.
export function readFilters(params) {
  const q = (params.get('q') ?? '').trim().slice(0, SEARCH_MAX).trim();
  const category = params.get('category') ?? '';
  const defaultSort = q ? 'relevance' : 'newest';
  const sort = params.get('sort');

  let minPrice = readInt(params.get('minPrice'));
  let maxPrice = readInt(params.get('maxPrice'));
  if (minPrice && maxPrice && minPrice > maxPrice) [minPrice, maxPrice] = [maxPrice, minPrice];

  return {
    q,
    category: SLUG.test(category) ? category : '',
    minPrice,
    maxPrice,
    inStock: params.get('inStock') === 'true',
    sort: Object.hasOwn(SORTS, sort) && (sort !== 'relevance' || q) ? sort : defaultSort,
    page: readInt(params.get('page')) ?? 1,
  };
}

// The shortest query string for these filters: defaults are left out.
export function toSearch(filters) {
  const { q, category, minPrice, maxPrice, inStock, sort, page } = filters;
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (category) params.set('category', category);
  if (minPrice) params.set('minPrice', minPrice);
  if (maxPrice) params.set('maxPrice', maxPrice);
  if (inStock) params.set('inStock', 'true');
  if (sort && sort !== (q ? 'relevance' : 'newest')) params.set('sort', sort);
  if (page > 1) params.set('page', page);
  const search = params.toString();
  return search && `?${search}`;
}

export const productsPath = (filters = {}) => `/products${toSearch(filters)}`;

export const toApiParams = ({ minPrice, maxPrice, inStock, ...filters }) => ({
  ...filters,
  minPrice: minPrice && minPrice * 100,
  maxPrice: maxPrice && maxPrice * 100,
  inStock: inStock || null,
  limit: PAGE_SIZE,
});
