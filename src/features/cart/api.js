import {
  useIsMutating,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useAuth, userKey } from '@/features/auth/api';
import { api } from '@/lib/api-client';
import { ROLES } from '@/lib/roles';
import { getSession, useSession } from '@/lib/session';
import { applyPending } from './pending';

const cartKey = (userId) => userKey(userId, 'cart');

export const MAX_LINE_QUANTITY = 10; // CART_ITEM_QUANTITY_MAX in the backend.

// The changes to one user's cart, as TanStack Query names them.
const changesKey = (userId) => ['cart-change', userId];

// Only customers have a cart; for guests this query stays idle. The API reads
// prices and stock on every request, so the answer is never treated as fresh.
// What is returned already shows the changes that are still on their way.
export function useCart() {
  const { user } = useAuth();
  const session = useSession();
  // The role kept with the session lets the cart load beside the account.
  const role = user?.role ?? session?.role;
  const { data, error, refetch } = useQuery({
    queryKey: cartKey(session?.userId),
    queryFn: async ({ signal }) => (await api.get('/cart', { signal })).cart,
    enabled: Boolean(session) && role === ROLES.CUSTOMER,
    staleTime: 0,
  });
  const pending = useMutationState({
    filters: { mutationKey: changesKey(session?.userId), status: 'pending' },
    select: ({ options, state }) => ({
      kind: options.mutationKey.at(-1),
      variables: state.variables,
    }),
  });
  return { data: data && applyPending(data, pending), error, refetch };
}

// How many cart changes are still waiting for the server.
export function usePendingCartChanges() {
  const userId = useSession()?.userId;
  return useIsMutating({ mutationKey: changesKey(userId) });
}

export const countUnits = (items) => items.reduce((sum, { quantity }) => sum + quantity, 0);

// Every cart endpoint answers with the whole cart, so the answer replaces the
// cached one. The shared scope runs the changes one after the other: two
// answers can never arrive in the wrong order. The screen does not wait: see
// pending.js.
function useCartMutation(kind, mutationFn) {
  const queryClient = useQueryClient();
  const userId = useSession()?.userId;
  const queryKey = cartKey(userId);
  return useMutation({
    mutationKey: [...changesKey(userId), kind],
    scope: { id: 'cart' },
    mutationFn,
    onSuccess: async ({ cart }) => {
      // A read that started before this change would bring the old cart back.
      await queryClient.cancelQueries({ queryKey });
      // Not after a logout: the private cache was just emptied.
      if (getSession()?.userId === userId) queryClient.setQueryData(queryKey, cart);
    },
    // A refused change usually means that the cart on the screen is old.
    onError: () => queryClient.invalidateQueries({ queryKey }),
  });
}

// `line` is what the cart can show before the server answers. It is not sent.
export const useAddToCart = () =>
  useCartMutation('add', ({ variantId, quantity }) =>
    api.post('/cart/items', { variantId, quantity }),
  );

export const useSetQuantity = () =>
  useCartMutation('set', ({ variantId, quantity }) =>
    api.patch(`/cart/items/${variantId}`, { quantity }),
  );

export const useRemoveFromCart = () =>
  useCartMutation('remove', (variantId) => api.delete(`/cart/items/${variantId}`));

export const useClearCart = () => useCartMutation('clear', () => api.delete('/cart'));
