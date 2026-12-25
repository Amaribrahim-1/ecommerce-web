import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth, userKey } from '@/features/auth/api';
import { api } from '@/lib/api-client';
import { ROLES } from '@/lib/roles';
import { getSession, useSession } from '@/lib/session';

const cartKey = (userId) => userKey(userId, 'cart');

// Only customers have a cart; for guests this query stays idle. The API reads
// prices and stock on every request, so the answer is never treated as fresh.
export function useCart() {
  const { user } = useAuth();
  return useQuery({
    queryKey: cartKey(user?._id),
    queryFn: async ({ signal }) => (await api.get('/cart', { signal })).cart,
    enabled: user?.role === ROLES.CUSTOMER,
    staleTime: 0,
  });
}

export const countUnits = (items) => items.reduce((sum, { quantity }) => sum + quantity, 0);

// Every cart endpoint answers with the whole cart, so the answer replaces the
// cached one. The shared scope runs the changes one after the other: two
// answers can never arrive in the wrong order.
function useCartMutation(mutationFn) {
  const queryClient = useQueryClient();
  const userId = useSession()?.userId;
  const queryKey = cartKey(userId);
  return useMutation({
    scope: { id: 'cart' },
    mutationFn,
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: ({ cart }) => {
      // Not after a logout: the private cache was just emptied.
      if (getSession()?.userId === userId) queryClient.setQueryData(queryKey, cart);
    },
    // A refused change usually means that the cart on the screen is old.
    onError: () => queryClient.invalidateQueries({ queryKey }),
  });
}

export const useAddToCart = () =>
  useCartMutation(({ variantId, quantity }) => api.post('/cart/items', { variantId, quantity }));

export const useSetQuantity = () =>
  useCartMutation(({ variantId, quantity }) => api.patch(`/cart/items/${variantId}`, { quantity }));

export const useRemoveFromCart = () =>
  useCartMutation((variantId) => api.delete(`/cart/items/${variantId}`));

export const useClearCart = () => useCartMutation(() => api.delete('/cart'));
