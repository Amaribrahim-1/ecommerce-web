import { keepPreviousData } from '@tanstack/react-query';
import { useAdminQuery } from '@/features/dashboard/api';
import { api } from '@/lib/api-client';
import { toMoments } from '@/lib/day-range';

export const useSales = (range) =>
  useAdminQuery(
    ['reports', 'sales', range],
    async ({ signal }) =>
      (await api.get('/admin/reports/sales', { signal, params: toMoments(range) })).report,
    { placeholderData: keepPreviousData },
  );

export function useLowStock({ threshold, page }) {
  const params = { threshold, page, limit: 20 };
  return useAdminQuery(
    ['reports', 'low-stock', params],
    async ({ signal }) => {
      const { data, meta } = await api.getPage('/admin/reports/low-stock', { signal, params });
      return { variants: data.variants, ...meta };
    },
    { placeholderData: keepPreviousData },
  );
}
