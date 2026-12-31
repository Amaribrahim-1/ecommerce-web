import { useAdminMutation, useAdminQuery } from '@/features/dashboard/api';
import { api } from '@/lib/api-client';

// Every category, hidden ones too, each with its productCount.
export const useStaffCategories = () =>
  useAdminQuery(['categories'], async ({ signal }) => {
    const categories = [];
    let totalPages = 1;
    for (let page = 1; page <= totalPages; page += 1) {
      const params = { page, limit: 100 };
      const { data, meta } = await api.getPage('/admin/categories', { signal, params });
      categories.push(...data.categories);
      totalPages = meta.totalPages;
    }
    return categories;
  });

export const useSaveCategory = () =>
  useAdminMutation(({ id, values }) =>
    id ? api.patch(`/admin/categories/${id}`, values) : api.post('/admin/categories', values),
  );

export const useDeleteCategory = () =>
  useAdminMutation((id) => api.delete(`/admin/categories/${id}`));
