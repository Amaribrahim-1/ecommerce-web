import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { startSession, useSession } from '@/lib/session';

// Private data is cached under the user it belongs to, so another account in
// the same browser can never see it. src/main.jsx empties it on logout.
export const userKey = (userId, ...rest) => ['user', userId, ...rest];

// The same key for whoever is logged in now.
export const useUserKey = (...rest) => userKey(useSession()?.userId, ...rest);

const meKey = (userId) => userKey(userId, 'me');

// Who is using the app: status is guest, loading, error or ready.
export function useAuth() {
  const session = useSession();
  const { data, error, refetch } = useQuery({
    queryKey: meKey(session?.userId),
    queryFn: async ({ signal }) => (await api.get('/users/me', { signal })).user,
    enabled: Boolean(session),
  });

  if (!session) return { status: 'guest', user: null };
  if (data) return { status: 'ready', user: data };
  if (error) return { status: 'error', user: null, error, retry: refetch };
  return { status: 'loading', user: null };
}

// Register, login and password change all answer with { user, token }.
function useSessionMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: ({ user, token }) => {
      queryClient.setQueryData(meKey(user._id), user);
      startSession({ user, token });
    },
  });
}

export const useLogin = () =>
  useSessionMutation((values) => api.post('/auth/login', values, { anonymous: true }));

export const useRegister = () =>
  useSessionMutation((values) => api.post('/auth/register', values, { anonymous: true }));

export const useChangePassword = () =>
  useSessionMutation((values) => api.patch('/auth/password', values));

export const useForgotPassword = () =>
  useMutation({
    mutationFn: (values) => api.post('/auth/forgot-password', values, { anonymous: true }),
  });

export const useResetPassword = () =>
  useMutation({
    mutationFn: (values) => api.post('/auth/reset-password', values, { anonymous: true }),
  });

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes) => api.patch('/users/me', changes),
    onSuccess: ({ user }) => queryClient.setQueryData(meKey(user._id), user),
  });
}
