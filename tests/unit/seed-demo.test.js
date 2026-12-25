import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { DEMO_CATEGORIES, DEMO_PRODUCTS } from '@/mocks/catalog';
import { seedDemo } from '../../scripts/seed-demo';

// Just enough of the admin API to run the script against.
function fakeApi({ role = 'admin' } = {}) {
  const state = { categories: [], products: [], failStockAfter: Infinity, methods: new Set() };
  let id = 0;
  const conflict = [409, { status: 'fail', message: 'Conflict' }];
  const list = (key, items, params) => {
    const [page, limit] = [Number(params.get('page')), 10]; // Small, to need several pages.
    const meta = { page, limit, total: items.length, totalPages: Math.ceil(items.length / limit) };
    return [200, { data: { [key]: items.slice((page - 1) * limit, page * limit) }, meta }];
  };
  const answer = (method, { pathname, searchParams }, body, token) => {
    const path = pathname.replace('/api/v1', '');
    if (path === '/auth/login') return [200, { data: { user: { role }, token: 'secret' } }];
    if (method === 'GET' && path === '/categories') {
      return list('categories', state.categories, searchParams);
    }
    if (token !== 'Bearer secret') return [401, { message: 'No token' }];
    if (method === 'GET') return list('products', state.products, searchParams);
    if (path === '/admin/categories') {
      if (state.categories.some(({ name }) => name === body.name)) return conflict;
      state.categories.push({ _id: `c${(id += 1)}`, ...body });
      return [201, { data: { category: state.categories.at(-1) } }];
    }
    if (path === '/admin/products') {
      if (state.products.some(({ title }) => title === body.title)) return conflict;
      const variants = body.variants.map((variant) => {
        if ('stock' in variant) throw new Error('stock is refused by the API');
        return { _id: `v${(id += 1)}`, ...variant, stock: 0, initialStockSet: false };
      });
      state.products.push({ ...body, variants });
      return [201, { data: { product: body, variants } }];
    }
    const variantId = path.match(/^\/admin\/variants\/(\w+)\/stock-adjustments$/)[1];
    if ((state.failStockAfter -= 1) < 0) return [500, { message: 'Something went wrong' }];
    const variant = state.products
      .flatMap(({ variants }) => variants)
      .find(({ _id }) => _id === variantId);
    if (variant.initialStockSet) return conflict;
    Object.assign(variant, { stock: body.change, initialStockSet: true });
    return [201, { data: { variant } }];
  };
  fetch.mockImplementation(async (url, { method, headers, body }) => {
    state.methods.add(method);
    const [status, payload] = answer(
      method,
      new URL(url),
      body && JSON.parse(body),
      headers.Authorization,
    );
    return new Response(JSON.stringify(payload), { status });
  });
  return state;
}

const run = () =>
  seedDemo({ apiUrl: 'http://api.test/api/v1', email: 'a@b.c', password: 'x', log: () => {} });
const stockOf = (products) =>
  products.flatMap(({ variants }) => variants.map(({ sku, stock }) => [sku, stock]));

beforeEach(() => vi.stubGlobal('fetch', vi.fn()));
afterEach(() => vi.unstubAllGlobals());

test('adds everything once, and only adds', async () => {
  const api = fakeApi();
  const counts = await run();
  expect(counts).toMatchObject({
    categories: DEMO_CATEGORIES.length,
    products: DEMO_PRODUCTS.length,
    skipped: 0,
  });
  expect(stockOf(api.products)).toEqual(stockOf(DEMO_PRODUCTS));

  expect(await run()).toEqual({ categories: 0, products: 0, stock: 0, skipped: 0 });
  expect([...api.methods].sort()).toEqual(['GET', 'POST']);
});

test('finishes a run that was interrupted', async () => {
  const api = fakeApi();
  api.failStockAfter = 20;
  await expect(run()).rejects.toThrow('500');
  api.failStockAfter = Infinity;
  await run();
  expect(stockOf(api.products)).toEqual(stockOf(DEMO_PRODUCTS));
});

test('leaves the data of others alone', async () => {
  const api = fakeApi();
  const mine = { title: DEMO_PRODUCTS[0].title, variants: [{ sku: 'MINE-1', stock: 0 }] };
  api.products.push(mine);
  expect(await run()).toMatchObject({ products: DEMO_PRODUCTS.length - 1, skipped: 1 });
  expect(mine.variants).toEqual([{ sku: 'MINE-1', stock: 0 }]);
});

test('refuses an account without catalog rights', async () => {
  const api = fakeApi({ role: 'customer' });
  await expect(run()).rejects.toThrow('Use an admin or a catalog manager');
  expect(api.methods).toEqual(new Set(['POST']));
});
