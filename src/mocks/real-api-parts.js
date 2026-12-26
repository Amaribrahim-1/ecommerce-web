import { bypass } from 'msw';
import { API_URL } from '@/lib/config';
import { Failure, handleLocal } from './core';
import { hasDemo } from './demo-mode';
import { manageOrderHandlers } from './manage-order-handlers';
import { orderHandlers } from './order-handlers';
import { lowStockHandlers, salesHandlers } from './report-handlers';
import { returnHandlers } from './return-handlers';

// The parts that the real API does not have yet, while it runs. Users, prices,
// addresses, the cart and the stock counts are the real ones. An order is placed
// there too, as soon as it can be; what happens to it next, and returns, are kept
// in this browser. Three things cannot be copied from here: the stock does not go
// down, the use of a coupon is not counted, and nothing gets into the audit log.
async function callApi({ request }, method, path, body) {
  // Past the demo API: it would wait for the request that is being answered now,
  // for ever.
  const real = bypass(API_URL + path, {
    method,
    headers: {
      Authorization: request.headers.get('authorization') ?? '',
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
  });
  const response = await fetch(real);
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
  // The real order is copied here, because the API cannot show it yet.
  place: async (info, user) => {
    if (hasDemo('placeOrder')) return null;
    const body = await info.request.json();
    const { order } = (await callApi(info, 'POST', '/orders', body)).data;
    const { _id, name, email, phone } = user;
    return { ...order, customer: { _id, name, email, phone } };
  },
  // A placed order empties the cart, so the shopper cannot order it twice.
  placed: (info) => callApi(info, 'DELETE', '/cart'),
  cancelled: () => {},
  record: () => {},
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

// placeOrder has no handlers of its own: orderHandlers asks for it.
export const handlersOf = (parts) =>
  parts.flatMap((part) => PARTS[part]?.(handleLocal, store) ?? []);
