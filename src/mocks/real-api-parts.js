import { API_URL } from '@/lib/config';
import { Failure, handleLocal } from './core';
import { hasDemo } from './demo-mode';
import { manageOrderHandlers } from './manage-order-handlers';
import { orderHandlers } from './order-handlers';
import { lowStockHandlers, salesHandlers } from './report-handlers';
import { returnHandlers } from './return-handlers';

// The parts that the real API does not have yet, while it runs. Users, prices,
// addresses, the cart and the stock counts are the real ones; only orders and
// returns are kept in this browser. Three things cannot be copied from here: the
// stock does not go down, the use of a coupon is not counted, and nothing gets
// into the audit log.
async function callApi({ request }, method, path, body) {
  const response = await fetch(API_URL + path, {
    method,
    headers: {
      Authorization: request.headers.get('authorization') ?? '',
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
  });
  const payload = await response.json();
  if (!response.ok) throw new Failure(response.status, payload.message, payload.details);
  return payload;
}

async function readAll(info, path, key) {
  const items = [];
  let totalPages = 1;
  for (let page = 1; page <= totalPages; page += 1) {
    const { data, meta } = await callApi(info, 'GET', `${path}?limit=100&page=${page}`);
    items.push(...data[key]);
    totalPages = meta.totalPages;
  }
  return items;
}

const store = {
  identify: async (info, roles) => {
    const { user } = (await callApi(info, 'GET', '/users/me')).data;
    if (!roles.includes(user.role)) {
      throw new Failure(403, 'You do not have permission to perform this action.');
    }
    return user;
  },
  price: async (info, user, { addressId, couponCode }) => {
    const { data } = await callApi(info, 'POST', '/checkout/quote', { addressId, couponCode });
    return { quote: data.quote, address: user.addresses.find(({ _id }) => _id === addressId) };
  },
  // A placed order empties the cart, so the shopper cannot order it twice.
  placed: (info) => callApi(info, 'DELETE', '/cart'),
  cancelled: () => {},
  record: () => {},
  // Asked only when that part is real: a request to a mocked one would wait for
  // the request that is being answered now, for ever.
  findOrder: async (info, id) =>
    hasDemo('orders') ? null : (await callApi(info, 'GET', `/users/me/orders/${id}`)).data.order,
  allOrders: (info) =>
    hasDemo('manageOrders') ? info.db.orders : readAll(info, '/admin/orders', 'orders'),
  allProducts: (info) => readAll(info, '/admin/products', 'products'),
};

const PARTS = {
  orders: orderHandlers,
  manageOrders: manageOrderHandlers,
  returns: returnHandlers,
  sales: salesHandlers,
  lowStock: lowStockHandlers,
};

export const handlersOf = (parts) => parts.flatMap((part) => PARTS[part](handleLocal, store));
