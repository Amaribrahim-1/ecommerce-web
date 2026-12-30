import { bypass } from 'msw';
import { API_URL } from '@/lib/config';
import { Failure, handleLocal } from './core';
import { lowStockHandlers, salesHandlers } from './report-handlers';
import { returnHandlers } from './return-handlers';

// The parts that the real API does not have yet (Phase 7), while it runs. The
// reports count the real orders and products. A return stays in this browser: it
// never reaches the API, the stock or the audit log.
async function callApi({ request }, path) {
  // Past the demo API: it would wait for the request that is being answered now,
  // for ever.
  const real = bypass(API_URL + path, {
    headers: { Authorization: request.headers.get('authorization') ?? '' },
  });
  const response = await fetch(real);
  const payload = await response.json();
  if (!response.ok) throw new Failure(response.status, payload.message, payload.details);
  return payload;
}

async function readAll(info, path, key, filters) {
  const items = [];
  let totalPages = 1;
  for (let page = 1; page <= totalPages; page += 1) {
    const query = new URLSearchParams({ ...filters, limit: 100, page });
    const { data, meta } = await callApi(info, `${path}?${query}`);
    items.push(...data[key]);
    totalPages = meta.totalPages;
  }
  return items;
}

const store = {
  identify: async (info, roles) => {
    const { user } = (await callApi(info, '/users/me')).data;
    if (!roles.includes(user.role)) {
      throw new Failure(403, 'You do not have permission to perform this action.');
    }
    return user;
  },
  record: () => {},
  findOrder: async (info, id) => (await callApi(info, `/users/me/orders/${id}`)).data.order,
  // The rows of the real list have no discount and no coupon.
  allOrders: async (info, range) => {
    const rows = await readAll(info, '/admin/orders', 'orders', range);
    return Promise.all(
      rows.map(async ({ _id }) => (await callApi(info, `/admin/orders/${_id}`)).data.order),
    );
  },
  allProducts: (info) => readAll(info, '/admin/products', 'products'),
};

// A part leaves this list by hand, when all its routes are built and compared
// with the mock. Asking the API for them cannot tell: a router that checks the
// token for all its paths answers 401 for a route that was never built too, as
// /users/me/orders does today for /:id/return-requests.
export const PARTS = {
  returns: returnHandlers(handleLocal, store),
  sales: salesHandlers(handleLocal, store),
  lowStock: lowStockHandlers(handleLocal, store),
};
