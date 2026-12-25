import { createBrowserRouter } from 'react-router';
import { PageLoader } from '@/components/shared/states';
import { GuestOnly, RequireArea } from '@/features/auth/guards';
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
              {
                path: 'account',
                lazy: page(() => import('@/features/account/account-layout')),
                children: [
                  { index: true, lazy: page(() => import('@/features/account/profile-page')) },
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
            ],
          },
        ],
      },
      { path: '*', Component: NotFoundPage },
    ],
  },
]);
