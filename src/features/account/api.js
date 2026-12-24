import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { userKey } from '@/features/auth/api';
import { api } from '@/lib/api-client';
import { useSession } from '@/lib/session';

const useAddressesKey = () => userKey(useSession()?.userId, 'addresses');

export function useAddresses() {
  return useQuery({
    queryKey: useAddressesKey(),
    queryFn: async ({ signal }) => (await api.get('/users/me/addresses', { signal })).addresses,
  });
}

// The server decides which address is the default, so the list is read again
// after every change. It also runs after a failure: a 404 or 409 means the
// list on the screen is old.
function useAddressMutation(mutationFn) {
  const queryClient = useQueryClient();
  const queryKey = useAddressesKey();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
}

export const useSaveAddress = () =>
  useAddressMutation(({ id, values }) =>
    id ? api.patch(`/users/me/addresses/${id}`, values) : api.post('/users/me/addresses', values),
  );

export const useSetDefaultAddress = () =>
  useAddressMutation((id) => api.patch(`/users/me/addresses/${id}`, { isDefault: true }));

export const useDeleteAddress = () =>
  useAddressMutation((id) => api.delete(`/users/me/addresses/${id}`));
