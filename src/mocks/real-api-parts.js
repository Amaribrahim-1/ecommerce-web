import { bypass } from 'msw';
import { API_URL } from '@/lib/config';
import { Failure, handleLocal } from './core';
import { returnHandlers } from './return-handlers';

// The parts that the real API does not have yet (P7-T04), while it runs. A return
// stays in this browser: it never reaches the API, the stock or the audit log.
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
};

// A part leaves this list by hand, when all its routes are built and compared
// with the mock. Asking the API for them cannot tell: a router that checks the
// token for all its paths answers 401 for a route that was never built too, as
// /users/me/orders does today for /:id/return-requests.
export const PARTS = {
  returns: returnHandlers(handleLocal, store),
};
