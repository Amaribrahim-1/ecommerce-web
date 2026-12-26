import { createBrowserRouter } from 'react-router';
import { PageLoader } from '@/components/shared/states';
import { GuestOnly, RequireArea, RequireRole } from '@/features/auth/guards';
import { ACCESS } from '@/lib/roles';
import { Root } from './root';
import { CrashPage, NotFoundPage } from './status-pages';

// Each page is its own download, so a shopper never loads the dashboard.
const page = (load) => async () => ({ Component: (await load()).default });

export const router = createBrowserRouter([
  {
    Component: Root,
    ErrorBoundary: CrashPage,
    HydrateFallback: PageLoader,
    children: [
      {
        lazy: page(() => import('@/features/store/store-layout')),
        children: [
          { index: true, lazy: page(() => import('@/features/store/home-page')) },
          { path: 'products', lazy: page(() => import('@/features/catalog/products-page')) },
          { path: 'products/:slug', lazy: page(() => import('@/features/catalog/product-page')) },
          {
            element: <RequireArea area="customer" />,
            children: [
              { path: 'cart', lazy: page(() => import('@/features/cart/cart-page')) },
              { path: 'checkout', lazy: page(() => import('@/features/checkout/checkout-page')) },
              {
                path: 'account',
                lazy: page(() => import('@/features/account/account-layout')),
                children: [
                  { index: true, lazy: page(() => import('@/features/account/profile-page')) },
                  { path: 'orders', lazy: page(() => import('@/features/orders/orders-page')) },
                  { path: 'orders/:id', lazy: page(() => import('@/features/orders/order-page')) },
                  {
                    path: 'addresses',
                    lazy: page(() => import('@/features/account/addresses-page')),
                  },
                  {
                    path: 'password',
                    lazy: page(() => import('@/features/account/password-page')),
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        lazy: page(() => import('@/features/auth/auth-layout')),
        children: [
          {
            element: <GuestOnly />,
            children: [
              { path: 'login', lazy: page(() => import('@/features/auth/login-page')) },
              { path: 'register', lazy: page(() => import('@/features/auth/register-page')) },
              {
                path: 'forgot-password',
                lazy: page(() => import('@/features/auth/forgot-password-page')),
              },
            ],
          },
          {
            path: 'reset-password',
            lazy: page(() => import('@/features/auth/reset-password-page')),
          },
        ],
      },
      {
        path: 'dashboard',
        element: <RequireArea area="staff" />,
        children: [
          {
            lazy: page(() => import('@/features/dashboard/dashboard-layout')),
            children: [
              { index: true, lazy: page(() => import('@/features/dashboard/overview-page')) },
              { path: 'profile', lazy: page(() => import('@/features/account/profile-page')) },
              { path: 'password', lazy: page(() => import('@/features/account/password-page')) },
              {
                element: <RequireRole roles={ACCESS.catalog} />,
                children: [
                  {
                    path: 'categories',
                    lazy: page(() => import('@/features/manage-categories/categories-page')),
                  },
                  {
                    path: 'products',
                    lazy: page(() => import('@/features/manage-products/products-page')),
                  },
                  {
                    path: 'products/new',
                    lazy: page(() => import('@/features/manage-products/new-product-page')),
                  },
                  {
                    path: 'products/:id',
                    lazy: page(() => import('@/features/manage-products/edit-product-page')),
                  },
                  {
                    path: 'low-stock',
                    lazy: page(() => import('@/features/reports/low-stock-page')),
                  },
                ],
              },
              {
                element: <RequireRole roles={ACCESS.orders} />,
                children: [
                  {
                    path: 'orders',
                    lazy: page(() => import('@/features/manage-orders/orders-page')),
                  },
                  {
                    path: 'orders/:id',
                    lazy: page(() => import('@/features/manage-orders/order-page')),
                  },
                  {
                    path: 'returns',
                    lazy: page(() => import('@/features/manage-returns/returns-page')),
                  },
                ],
              },
              {
                element: <RequireRole roles={ACCESS.adminOnly} />,
                children: [
                  { path: 'sales', lazy: page(() => import('@/features/reports/sales-page')) },
                  { path: 'coupons', lazy: page(() => import('@/features/coupons/coupons-page')) },
                  { path: 'shipping', lazy: page(() => import('@/features/shipping/zones-page')) },
                  { path: 'staff', lazy: page(() => import('@/features/staff/staff-page')) },
                  { path: 'audit-log', lazy: page(() => import('@/features/audit/audit-page')) },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', Component: NotFoundPage },
    ],
  },
]);
