import { keepPreviousData } from '@tanstack/react-query';
import { useAdminMutation, useAdminQuery } from '@/features/dashboard/api';
import { api } from '@/lib/api-client';

export function useCoupons({ status, page }) {
  const params = { status, page, limit: 20 };
  return useAdminQuery(
    ['coupons', 'list', params],
    async ({ signal }) => {
      const { data, meta } = await api.getPage('/admin/coupons', { signal, params });
      return { coupons: data.coupons, ...meta };
    },
    { placeholderData: keepPreviousData },
  );
}

export const useSaveCoupon = () =>
  useAdminMutation(({ id, body }) =>
    id ? api.patch(`/admin/coupons/${id}`, body) : api.post('/admin/coupons', body),
  );
