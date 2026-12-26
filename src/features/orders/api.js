import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUserKey } from '@/features/auth/api';
import { api } from '@/lib/api-client';

// The store moves an order on while the customer is away, so an order is asked
// for again whenever its page opens.
export function useOrders(filters) {
  return useQuery({
    queryKey: useUserKey('orders', 'list', filters),
    queryFn: async ({ signal }) => {
      const { data, meta } = await api.getPage('/users/me/orders', {
        signal,
        params: { ...filters, limit: 10 },
      });
      return { orders: data.orders, ...meta };
    },
    staleTime: 0,
    placeholderData: keepPreviousData,
  });
}

export function useOrder(id) {
  return useQuery({
    queryKey: useUserKey('orders', 'detail', id),
    queryFn: async ({ signal }) =>
      (await api.get(`/users/me/orders/${encodeURIComponent(id)}`, { signal })).order,
    staleTime: 0,
  });
}

// Orders take stock out and put it back, so the store's products are old too.
export function useRefreshOrders() {
  const queryClient = useQueryClient();
  const ordersKey = useUserKey('orders');
  return () =>
    Promise.all(
      [ordersKey, ['products']].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    );
}

export function useCancelOrder(id) {
  const refresh = useRefreshOrders();
  return useMutation({
    mutationFn: (reason) => api.post(`/users/me/orders/${id}/cancel`, reason ? { reason } : {}),
    // Also after a refusal: a 409 means that the order has moved on.
    onSettled: () => refresh(),
  });
}
