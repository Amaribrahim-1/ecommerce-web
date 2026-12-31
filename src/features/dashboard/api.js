import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUserKey } from '@/features/auth/api';

// Every staff query lives under one key, and is asked again whenever its screen
// opens: prices and stock can change in another window at any time.
export function useAdminQuery(key, queryFn, options) {
  return useQuery({
    queryKey: useUserKey('admin', ...key),
    queryFn,
    staleTime: 0,
    ...options,
  });
}

// One change can show in several places (a price is in the product, in the list
// and in the audit log), so all staff data is read again after each. The store
// too: it has its own cache of products and categories. This also runs after a
// refusal, because a 404 or 409 usually means that the screen was old.
export function useRefreshAdminData() {
  const queryClient = useQueryClient();
  const adminKey = useUserKey('admin');
  return (options) =>
    Promise.all(
      [adminKey, ['products'], ['categories'], ['delivery-governorates']].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey, ...options }),
      ),
    );
}

export function useAdminMutation(mutationFn) {
  const refresh = useRefreshAdminData();
  return useMutation({ mutationFn, onSettled: () => refresh() });
}
