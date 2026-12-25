import { Navigate, Outlet, useLocation } from 'react-router';
import { ForbiddenPage, ForbiddenSection } from '@/app/status-pages';
import { ErrorState, PageLoader } from '@/components/shared/states';
import { isStaff, pathAfterLogin } from '@/lib/roles';
import { getSessionEnding } from '@/lib/session';
import { useAuth } from './api';

// Keeps each side of the app to its own accounts. This is only navigation: the
// API checks the role again on every request.
export function RequireArea({ area }) {
  const auth = useAuth();
  const location = useLocation();

  if (auth.status === 'guest') {
    if (getSessionEnding()?.type === 'logout') {
      return <Navigate to={area === 'staff' ? '/login' : '/'} replace />;
    }
    const from = location.pathname + location.search;
    return <Navigate to="/login" replace state={{ from }} />;
  }
  if (auth.status === 'loading') return <PageLoader />;
  if (auth.status === 'error') return <ErrorState error={auth.error} onRetry={auth.retry} />;
  if (isStaff(auth.user) !== (area === 'staff')) return <ForbiddenPage user={auth.user} />;
  return <Outlet />;
}

// Inside the dashboard: a part of it that only some roles may open.
export function RequireRole({ roles }) {
  const { user } = useAuth();
  return roles.includes(user.role) ? <Outlet /> : <ForbiddenSection user={user} />;
}

// Login and register make no sense with an open session. It is also what moves
// the user on after they log in.
export function GuestOnly() {
  const auth = useAuth();
  const location = useLocation();

  if (auth.status === 'loading') return <PageLoader />;
  if (auth.status === 'error') return <ErrorState error={auth.error} onRetry={auth.retry} />;
  if (auth.status === 'ready') {
    return <Navigate to={pathAfterLogin(auth.user, location.state?.from)} replace />;
  }
  return <Outlet />;
}
