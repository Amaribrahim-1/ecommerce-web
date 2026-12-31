import { keepPreviousData } from '@tanstack/react-query';
import { useAdminMutation, useAdminQuery } from '@/features/dashboard/api';
import { api } from '@/lib/api-client';

export function useStaffReturns({ status, page }) {
  const params = { status, page, limit: 20 };
  return useAdminQuery(
    ['returns', params],
    async ({ signal }) => {
      const { data, meta } = await api.getPage('/admin/return-requests', { signal, params });
      return { requests: data.returnRequests, ...meta };
    },
    { placeholderData: keepPreviousData },
  );
}

// `changes` is { status } (with received also { restock }) or { refundStatus }.
export const useUpdateReturn = () =>
  useAdminMutation(({ id, changes }) => api.patch(`/admin/return-requests/${id}`, changes));
