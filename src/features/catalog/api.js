import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { toApiParams } from './filters';

export function useCategories(options) {
  return useQuery({
    queryKey: ['categories'],
    // 100 is the API's largest page, far more than a menu can show.
    queryFn: async ({ signal }) =>
      (await api.get('/categories', { signal, params: { limit: 100 } })).categories,
    staleTime: 5 * 60_000,
    ...options,
  });
}

function useProductList(params, options) {
  return useQuery({
    queryKey: ['products', 'list', params],
    queryFn: async ({ signal }) => {
      const { data, meta } = await api.getPage('/products', { signal, params });
      return { products: data.products, ...meta };
    },
    ...options,
  });
}

// The old page stays on the screen until the next one is here.
export const useProducts = (filters) =>
  useProductList(toApiParams(filters), { placeholderData: keepPreviousData });

export const useNewestProducts = (limit) => useProductList({ sort: 'newest', limit });

export const productKey = (slug) => ['products', 'detail', slug];

export function useProduct(slug) {
  return useQuery({
    queryKey: productKey(slug),
    queryFn: async ({ signal }) =>
      (await api.get(`/products/${encodeURIComponent(slug)}`, { signal })).product,
  });
}
