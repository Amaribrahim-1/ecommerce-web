import { useAdminMutation } from '@/features/dashboard/api';
import { useWholeCatalog } from '@/features/manage-products/api';
import { api } from '@/lib/api-client';

export const useSaveCategory = () =>
  useAdminMutation(({ id, values }) =>
    id ? api.patch(`/admin/categories/${id}`, values) : api.post('/admin/categories', values),
  );

export const useDeleteCategory = () =>
  useAdminMutation((id) => api.delete(`/admin/categories/${id}`));

// The API lists active categories only. A hidden one is still written in each of
// its products, so that is where the hidden ones are found. One without products
// cannot be found at all (docs/api-gaps.md), so the page never makes such one.
export function readCategoryFacts({ products, isComplete }) {
  const counts = new Map();
  const hidden = new Map();
  for (const { category } of products) {
    if (!category) continue;
    counts.set(category._id, (counts.get(category._id) ?? 0) + 1);
    if (!category.isActive) hidden.set(category._id, category);
  }
  return {
    // undefined when some products were not read: "0" would be a guess.
    countOf: (id) => counts.get(id) ?? (isComplete ? 0 : undefined),
    hidden: [...hidden.values()].sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export function useCategoryFacts() {
  const { data, error, refetch } = useWholeCatalog();
  return { facts: data && readCategoryFacts(data), error, refetch };
}
