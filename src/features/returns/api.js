import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUserKey } from '@/features/auth/api';
import { api } from '@/lib/api-client';

// The customer's requests for one order. 100 is the most that one page holds, far
// more than one order can have.
export function useOrderReturns(orderId) {
  const params = { orderId, limit: 100 };
  return useQuery({
    queryKey: [...useUserKey('returns'), orderId],
    queryFn: async ({ signal }) =>
      (await api.get('/users/me/return-requests', { signal, params })).returnRequests,
    staleTime: 0,
  });
}

export function useRequestReturn(orderId) {
  const queryClient = useQueryClient();
  const returnsKey = useUserKey('returns');
  return useMutation({
    mutationFn: (body) => api.post(`/users/me/orders/${orderId}/return-requests`, body),
    onSettled: () => queryClient.invalidateQueries({ queryKey: returnsKey }),
  });
}
