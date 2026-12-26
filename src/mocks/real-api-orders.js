import { API_URL } from '@/lib/config';
import { Failure, handleLocalOrders } from './core';
import { orderHandlers } from './order-handlers';

// Orders while the real API runs but has no order endpoints yet. The price, the
// address and the cart are the real ones; only the order itself is kept in this
// browser. Two things cannot be copied from here: the stock does not go down,
// and the use of a coupon is not counted.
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
  return payload.data;
}

export const realApiOrderHandlers = orderHandlers(handleLocalOrders, {
  identify: async (info) => {
    const { user } = await callApi(info, 'GET', '/users/me');
    if (user.role !== 'customer') {
      throw new Failure(403, 'You do not have permission to perform this action.');
    }
    return user;
  },
  price: async (info, user, { addressId, couponCode }) => {
    const { quote } = await callApi(info, 'POST', '/checkout/quote', { addressId, couponCode });
    return { quote, address: user.addresses.find(({ _id }) => _id === addressId) };
  },
  // A placed order empties the cart, so the shopper cannot order it twice.
  placed: (info) => callApi(info, 'DELETE', '/cart'),
});
