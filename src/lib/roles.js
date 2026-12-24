export const ROLES = {
  ADMIN: 'admin',
  CATALOG_MANAGER: 'catalog_manager',
  ORDER_OPERATOR: 'order_operator',
  CUSTOMER: 'customer',
};

export const ROLE_LABELS = {
  [ROLES.ADMIN]: 'Admin',
  [ROLES.CATALOG_MANAGER]: 'Catalog manager',
  [ROLES.ORDER_OPERATOR]: 'Order operator',
  [ROLES.CUSTOMER]: 'Customer',
};

export const isStaff = (user) => Boolean(user) && user.role !== ROLES.CUSTOMER;

export const homePathFor = (user) => (isStaff(user) ? '/dashboard' : '/');

// Where to go after logging in: the page the user wanted, unless it belongs to
// the other side of the app.
export function pathAfterLogin(user, wanted) {
  if (!wanted) return homePathFor(user);
  const isDashboardPath = /^\/dashboard(\/|$)/.test(wanted);
  return isDashboardPath === isStaff(user) ? wanted : homePathFor(user);
}
