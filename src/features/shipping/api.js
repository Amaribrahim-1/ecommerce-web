import { useQuery } from '@tanstack/react-query';
import { useAdminMutation, useAdminQuery } from '@/features/dashboard/api';
import { api } from '@/lib/api-client';

// Public: the governorates that have delivery now, each with its fee.
export const useDeliveryGovernorates = () =>
  useQuery({
    queryKey: ['delivery-governorates'],
    queryFn: async ({ signal }) =>
      (await api.get('/delivery-governorates', { signal })).governorates,
  });

// One page of 100: there are 27 governorates, and a zone needs at least one.
export const useZones = () =>
  useAdminQuery(
    ['shipping-zones'],
    async ({ signal }) =>
      (await api.get('/admin/shipping-zones', { signal, params: { limit: 100 } })).shippingZones,
  );

export const useSaveZone = () =>
  useAdminMutation(({ id, values }) =>
    id
      ? api.patch(`/admin/shipping-zones/${id}`, values)
      : api.post('/admin/shipping-zones', values),
  );

export const useDeleteZone = () =>
  useAdminMutation((id) => api.delete(`/admin/shipping-zones/${id}`));
