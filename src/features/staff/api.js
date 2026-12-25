import { keepPreviousData } from '@tanstack/react-query';
import { useAdminMutation, useAdminQuery } from '@/features/dashboard/api';
import { api } from '@/lib/api-client';
import { ROLE_LABELS, ROLES } from '@/lib/roles';

const PAGE_SIZE = 20;
const STAFF_ROLES = Object.values(ROLES).filter((role) => role !== ROLES.CUSTOMER);

async function readUsers(signal, params) {
  const { data, meta } = await api.getPage('/admin/users', { signal, params });
  return { users: data.users, ...meta };
}

// The API filters by one role, and without a role customers come too. So "all
// staff" is one request per staff role, 100 of each, which a store never has.
async function readStaff(signal, email) {
  const pages = await Promise.all(
    STAFF_ROLES.map((role) => readUsers(signal, { role, email, limit: 100 })),
  );
  const users = pages.flatMap((page) => page.users).sort((a, b) => a.name.localeCompare(b.name));
  return { users, total: users.length, totalPages: 1 };
}

export function useUsers({ role, email, page }) {
  return useAdminQuery(
    ['users', { role, email, page: role ? page : 1 }],
    ({ signal }) =>
      role ? readUsers(signal, { role, email, page, limit: PAGE_SIZE }) : readStaff(signal, email),
    { placeholderData: keepPreviousData },
  );
}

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
