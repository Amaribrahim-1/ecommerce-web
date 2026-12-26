import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUserKey } from '@/features/auth/api';
import { api } from '@/lib/api-client';

// The customer's requests for one order. The API lists all of them together, so
// this reads the newest 100 and picks.
export function useOrderReturns(orderId) {
  return useQuery({
    queryKey: useUserKey('returns'),
    queryFn: async ({ signal }) =>
      (await api.get('/users/me/return-requests', { signal, params: { limit: 100 } }))
        .returnRequests,
    select: (requests) => requests.filter((request) => request.orderId === orderId),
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
