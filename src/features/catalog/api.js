import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { toApiParams } from './filters';

export function useCategories(options) {
  return useQuery({
    queryKey: ['categories'],
    // 100 is the API's largest page, far more than a menu can show.
    queryFn: async ({ signal }) =>
      (await api.get('/categories', { signal, params: { limit: 100 } })).categories,
    // Short, so a category the store removed soon leaves an open page too (see
    // store-layout.jsx).
    staleTime: 10_000,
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

const productQuery = (slug) => ({
  queryKey: productKey(slug),
  queryFn: async ({ signal }) =>
    (await api.get(`/products/${encodeURIComponent(slug)}`, { signal })).product,
});

export const useProduct = (slug) => useQuery(productQuery(slug));

// Asks for a product before its page opens, when a shopper points at it.
export function usePrefetchProduct() {
  const queryClient = useQueryClient();
  return (slug) => queryClient.prefetchQuery(productQuery(slug));
}

// What a list already said about a product, to show while the rest is loading.
export function useListedProduct(slug) {
  return useQueryClient()
    .getQueriesData({ queryKey: ['products', 'list'] })
    .flatMap(([, data]) => data?.products ?? [])
    .find((product) => product.slug === slug);
}
