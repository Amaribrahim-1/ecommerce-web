import { keepPreviousData } from '@tanstack/react-query';
import { useAdminMutation, useAdminQuery } from '@/features/dashboard/api';
import { api } from '@/lib/api-client';
import { toApiParams } from './filters';

async function readOrders(signal, params) {
  const { data, meta } = await api.getPage('/admin/orders', { signal, params });
  return { orders: data.orders, ...meta };
}

export function useStaffOrders(filters) {
  const params = { ...toApiParams(filters), limit: 20 };
  return useAdminQuery(['orders', 'list', params], ({ signal }) => readOrders(signal, params), {
    placeholderData: keepPreviousData,
  });
}

export const useStaffOrder = (id) =>
  useAdminQuery(
    ['orders', 'detail', id],
    async ({ signal }) =>
      (await api.get(`/admin/orders/${encodeURIComponent(id)}`, { signal })).order,
  );

// Every change of an order goes through here, because the shape of these
// endpoints is a guess (see docs/api-gaps.md). `action` is one of
// `allowedActions`: the next status, "paid" or "cancelled".
function sendAction(id, action, values) {
  const path = `/admin/orders/${id}`;
  if (action === 'paid') return api.post(`${path}/mark-paid`);
  if (action === 'cancelled') return api.post(`${path}/cancel`, values);
  return api.patch(`${path}/status`, { status: action, ...values });
}

export const useOrderAction = (id) =>
  useAdminMutation(({ action, values }) => sendAction(id, action, values));
