import { keepPreviousData, useMutation } from '@tanstack/react-query';
import { useAdminMutation, useAdminQuery, useRefreshAdminData } from '@/features/dashboard/api';
import { api } from '@/lib/api-client';
import { toCreateRequest } from './requests';

const PAGE_SIZE = 20;

const readPage = async (signal, params) => {
  const { data, meta } = await api.getPage('/admin/products', { signal, params });
  return { products: data.products, ...meta };
};

export function useStaffProducts({ category, visibility, page }) {
  const params = {
    page,
    limit: PAGE_SIZE,
    categoryId: category,
    isActive: visibility && visibility === 'active',
  };
  return useAdminQuery(['products', 'list', params], ({ signal }) => readPage(signal, params), {
    placeholderData: keepPreviousData,
  });
}

export function useStaffProduct(id) {
  return useAdminQuery(
    ['products', 'detail', id],
    async ({ signal }) =>
      (await api.get(`/admin/products/${encodeURIComponent(id)}`, { signal })).product,
  );
}

// Every product, read page by page. The API has no list of hidden categories and
// no way to look up one variant, but each product carries both. Stops after
// 2,000 products; `isComplete` says whether that was all of them.
const MAX_PAGES = 20;

export function useWholeCatalog(options) {
  return useAdminQuery(
    ['products', 'all'],
    async ({ signal }) => {
      const products = [];
      let totalPages = 1;
      for (let page = 1; page <= Math.min(totalPages, MAX_PAGES); page += 1) {
        const result = await readPage(signal, { page, limit: 100 });
        products.push(...result.products);
        totalPages = result.totalPages;
      }
      return { products, isComplete: totalPages <= MAX_PAGES };
    },
    options,
  );
}

const adjustStock = (variantId, body) =>
  api.post(`/admin/variants/${variantId}/stock-adjustments`, body);

// The API creates a variant without stock; the first units are a request of
// their own. By then the variant exists, so a failure here is not a failure of
// the whole thing: the SKUs are returned, and the page says which ones are left.
async function setFirstStock(created, wanted) {
  const failed = [];
  for (const { sku, stock } of wanted) {
    if (!stock) continue;
    try {
      const { _id } = created.find((variant) => variant.sku === sku);
      await adjustStock(_id, { change: stock, reason: 'initial_stock' });
    } catch {
      failed.push(sku);
    }
  }
  return failed;
}

export const useCreateProduct = () =>
  useAdminMutation(async (values) => {
    const { product, variants } = await api.post('/admin/products', toCreateRequest(values));
    return { product, withoutStock: await setFirstStock(variants, values.variants) };
  });

export const useUpdateProduct = (id) =>
  useAdminMutation((changes) => api.patch(`/admin/products/${id}`, changes));

// After a delete nothing is read again at once: the open page is about a product
// that is gone. The next screen reads what it needs.
export function useDeleteProduct(id) {
  const refresh = useRefreshAdminData();
  return useMutation({
    mutationFn: () => api.delete(`/admin/products/${id}`),
    onSuccess: () => refresh({ refetchType: 'none' }),
    onError: () => refresh(),
  });
}

export const useAddVariant = (productId) =>
  useAdminMutation(async ({ stock, ...values }) => {
    const { variant } = await api.post(`/admin/products/${productId}/variants`, values);
    const withoutStock = await setFirstStock([variant], [{ sku: variant.sku, stock }]);
    return { variant, stockFailed: withoutStock.length > 0 };
  });

export const useUpdateVariant = (productId, variantId) =>
  useAdminMutation((changes) =>
    api.patch(`/admin/products/${productId}/variants/${variantId}`, changes),
  );

export const useAdjustStock = (variantId) =>
  useAdminMutation((body) => adjustStock(variantId, body));
