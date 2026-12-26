import {
  ChartColumnIcon,
  HistoryIcon,
  PackageIcon,
  PackageMinusIcon,
  ShirtIcon,
  TagsIcon,
  TicketPercentIcon,
  TruckIcon,
  Undo2Icon,
  UsersIcon,
} from 'lucide-react';
import { ACCESS } from '@/lib/roles';

// The parts of the dashboard and who sees them.
const SECTIONS = [
  {
    title: 'Orders',
    text: 'Confirm, pack and ship orders, and confirm their cash.',
    roles: ACCESS.orders,
    to: '/dashboard/orders',
    icon: PackageIcon,
  },
  {
    title: 'Returns',
    text: 'Answer customers who want to give items back.',
    roles: ACCESS.orders,
    to: '/dashboard/returns',
    icon: Undo2Icon,
  },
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
    title: 'Low stock',
    text: 'What is sold out or about to be.',
    roles: ACCESS.catalog,
    to: '/dashboard/low-stock',
    icon: PackageMinusIcon,
  },
  {
    title: 'Sales',
    text: 'Money, orders and discounts between two days.',
    roles: ACCESS.adminOnly,
    to: '/dashboard/sales',
    icon: ChartColumnIcon,
  },
  {
    title: 'Coupons',
    text: 'Create discount codes and stop them.',
    roles: ACCESS.adminOnly,
    to: '/dashboard/coupons',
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
