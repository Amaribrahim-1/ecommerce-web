import { keepPreviousData } from '@tanstack/react-query';
import { useAdminMutation, useAdminQuery } from '@/features/dashboard/api';
import { api } from '@/lib/api-client';
import { ROLE_LABELS, ROLES } from '@/lib/roles';

const PAGE_SIZE = 20;

async function readUsers(signal, params) {
  const { data, meta } = await api.getPage('/admin/users', { signal, params });
  return { users: data.users, ...meta };
}

// No role chosen: every staff account, and no customers.
export function useUsers({ role, email, page }) {
  const params = { ...(role ? { role } : { staff: 'true' }), email, page, limit: PAGE_SIZE };
  return useAdminQuery(['users', params], ({ signal }) => readUsers(signal, params), {
    placeholderData: keepPreviousData,
  });
}

// For choosing one of them. 100 is more than a store has.
export const useAllStaff = () =>
  useAdminQuery(
    ['users', 'all-staff'],
    async ({ signal }) => (await readUsers(signal, { staff: 'true', limit: 100 })).users,
  );

export const useAddStaff = () => useAdminMutation((values) => api.post('/admin/users', values));

export const useChangeRole = () =>
  useAdminMutation(({ id, role }) => api.patch(`/admin/users/${id}/role`, { role }));

export const useChangeStatus = () =>
  useAdminMutation(({ id, isActive }) => api.patch(`/admin/users/${id}/status`, { isActive }));

export const ROLE_TEXTS = {
  [ROLES.ADMIN]: 'Everything: the catalog, orders, fees, staff and the audit log.',
  [ROLES.CATALOG_MANAGER]: 'Categories, products, prices and stock.',
  [ROLES.ORDER_OPERATOR]: 'Orders and cash payments.',
  [ROLES.CUSTOMER]: 'The store only. No dashboard.',
};

// What a refused change means and what to do. The list is already up to date
// when this is shown (useAdminMutation).
export function describeUserConflict(error, { name, role }) {
  if (error.status === 404) return `${name}'s account was deleted.`;
  if (error.status !== 409) return null;
  if (/already/i.test(error.message)) {
    return `Someone else just made this change. ${name} is ${ROLE_LABELS[role].toLowerCase()} now.`;
  }
  if (/active admin/i.test(error.message)) {
    return 'The store needs at least one active admin. Make someone else an admin first.';
  }
  if (/another request/i.test(error.message)) {
    return `Someone else changed ${name}'s account at the same moment. Check the list, then try again.`;
  }
  if (/own account/i.test(error.message)) {
    return 'You cannot change your own role or status. Ask another admin.';
  }
  return null;
}
