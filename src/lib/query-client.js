import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api-error';

// A 4xx answer will not change by asking again; a network error might.
const isWorthRetrying = (error) =>
  !(error instanceof ApiError) || error.status === 0 || error.status >= 500;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (failures, error) => failures < 1 && isWorthRetrying(error),
    },
  },
});
