import {
  HistoryIcon,
  PackageIcon,
  ShirtIcon,
  TagsIcon,
  TicketPercentIcon,
  TruckIcon,
  UsersIcon,
} from 'lucide-react';
import { ACCESS } from '@/lib/roles';

// The parts of the dashboard and who sees them. A section without `to` has no
// screens yet.
export const SECTIONS = [
  {
    title: 'Categories',
    text: 'Group products so customers can find them.',
    roles: ACCESS.catalog,
    to: '/dashboard/categories',
    icon: TagsIcon,
  },
  {
    title: 'Products and stock',
    text: 'Products, sizes, colors, prices and stock counts.',
    roles: ACCESS.catalog,
    to: '/dashboard/products',
    icon: ShirtIcon,
  },
  {
    title: 'Orders',
    text: 'Accept, pack and ship orders, and confirm cash payments.',
    roles: ACCESS.orders,
    icon: PackageIcon,
  },
  {
    title: 'Coupons',
    text: 'Create discount codes and end them.',
    roles: ACCESS.adminOnly,
    icon: TicketPercentIcon,
  },
  {
    title: 'Shipping zones',
    text: 'Delivery fees for each governorate.',
    roles: ACCESS.adminOnly,
    to: '/dashboard/shipping',
    icon: TruckIcon,
  },
  {
    title: 'Staff accounts',
    text: 'Add staff and change their roles.',
    roles: ACCESS.adminOnly,
    to: '/dashboard/staff',
    icon: UsersIcon,
  },
  {
    title: 'Audit log',
    text: 'Who changed what, and when.',
    roles: ACCESS.adminOnly,
    to: '/dashboard/audit-log',
    icon: HistoryIcon,
  },
];

export const sectionsFor = (role) => SECTIONS.filter(({ roles }) => roles.includes(role));
