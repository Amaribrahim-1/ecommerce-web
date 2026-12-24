import { ROLES } from '@/lib/roles';

const { ADMIN, CATALOG_MANAGER, ORDER_OPERATOR } = ROLES;

// What each role may do, from "Roles" in the backend's docs/02-decisions.md.
// A section gets a link in the sidebar once its screens exist (`to`).
export const SECTIONS = [
  {
    title: 'Categories',
    text: 'Group products so customers can find them.',
    roles: [ADMIN, CATALOG_MANAGER],
  },
  {
    title: 'Products and stock',
    text: 'Products, sizes, colors, prices and stock counts.',
    roles: [ADMIN, CATALOG_MANAGER],
  },
  {
    title: 'Orders',
    text: 'Accept, pack and ship orders, and confirm cash payments.',
    roles: [ADMIN, ORDER_OPERATOR],
  },
  { title: 'Coupons', text: 'Create discount codes and end them.', roles: [ADMIN] },
  { title: 'Shipping zones', text: 'Delivery fees for each governorate.', roles: [ADMIN] },
  { title: 'Staff accounts', text: 'Add staff and change their roles.', roles: [ADMIN] },
  { title: 'Audit log', text: 'Who changed what, and when.', roles: [ADMIN] },
];

export const sectionsFor = (role) => SECTIONS.filter(({ roles }) => roles.includes(role));
