import { useAdminMutation, useAdminQuery } from '@/features/dashboard/api';
import { api } from '@/lib/api-client';

// One page of 100: there are 27 governorates, and a zone needs at least one.
export const useZones = (options) =>
  useAdminQuery(
    ['shipping-zones'],
    async ({ signal }) =>
      (await api.get('/admin/shipping-zones', { signal, params: { limit: 100 } })).shippingZones,
    options,
  );

export const useSaveZone = () =>
  useAdminMutation(({ id, values }) =>
    id
      ? api.patch(`/admin/shipping-zones/${id}`, values)
      : api.post('/admin/shipping-zones', values),
  );

export const useDeleteZone = () =>
  useAdminMutation((id) => api.delete(`/admin/shipping-zones/${id}`));
