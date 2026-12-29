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

// Every change of an order goes through here. `allowedActions` names the state
// that the order would move to, and the API has one endpoint for each step. The
// last two are still a guess (see docs/api-gaps.md).
const ENDPOINTS = {
  accepted: 'accept',
  packing: 'pack',
  shipped: 'ship',
  delivered: 'deliver',
  paid: 'mark-paid',
  cancelled: 'cancel',
};
const sendAction = (id, action, values) =>
  api.post(`/admin/orders/${id}/${ENDPOINTS[action]}`, values);

export const useOrderAction = (id) =>
  useAdminMutation(({ action, values }) => sendAction(id, action, values));
