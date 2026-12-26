import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUserKey } from '@/features/auth/api';
import { useRefreshOrders } from '@/features/orders/api';
import { api } from '@/lib/api-client';

const askQuote = async (request, options) =>
  (await api.post('/checkout/quote', request, options)).quote;

// What the customer would pay now. It is a POST that stores nothing, so it is a
// query here. It is never kept after the page closes: an old total must not
// show up again. While another address is being priced, the last quote stays.
export function useQuote(request, { enabled }) {
  return useQuery({
    queryKey: useUserKey('quote', request),
    queryFn: ({ signal }) => askQuote(request, { signal }),
    enabled,
    staleTime: 0,
    gcTime: 0,
    placeholderData: keepPreviousData,
  });
}

// Tries a code before it is used, so a wrong one never disturbs the quote.
export const useTryCoupon = () => useMutation({ mutationFn: (request) => askQuote(request) });

export function usePlaceOrder() {
  const queryClient = useQueryClient();
  const cartKey = useUserKey('cart');
  const refreshOrders = useRefreshOrders();
  return useMutation({
    mutationFn: async (request) =>
      (await api.post('/orders', { ...request, paymentMethod: 'cod' })).order,
    // Not awaited: the page moves on to the order at once. After a failure too:
    // the cart or the prices on the screen may be old.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: cartKey });
      refreshOrders();
    },
  });
}
