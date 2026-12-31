import { useQueryClient } from '@tanstack/react-query';
import {
  ChevronDownIcon,
  KeyRoundIcon,
  LogOutIcon,
  MapPinIcon,
  PackageIcon,
  UserIcon,
} from 'lucide-react';
import { useEffect } from 'react';
import { Link, Navigate, Outlet, useLocation, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { ForbiddenPage } from '@/app/status-pages';
import { Logo } from '@/components/shared/logo';
import { Main, SkipLink } from '@/components/shared/page';
import { PageLoader } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/api';
import { CartLink } from '@/features/cart/cart-link';
import { useCategories } from '@/features/catalog/api';
import { productsPath } from '@/features/catalog/filters';
import { isStaff, ROLES } from '@/lib/roles';
import { clearSessionEnding, endSession, getSessionEnding, useSession } from '@/lib/session';
import { SearchBox } from './search-box';

const onDark = 'text-primary-foreground hover:bg-white/15 hover:text-primary-foreground';

function AccountMenu({ user }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className={`${onDark} max-w-52 aria-expanded:bg-white/15 aria-expanded:text-primary-foreground`}
        >
          <UserIcon />
          <span className="sr-only">Account menu of </span>
          <span className="truncate">{user.name}</span>
          <ChevronDownIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem asChild>
          <Link to="/account">
            <UserIcon /> Profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/account/orders">
            <PackageIcon /> Orders
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/account/addresses">
            <MapPinIcon /> Addresses
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/account/password">
            <KeyRoundIcon /> Password
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => endSession()}>
          <LogOutIcon /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function HeaderActions({ auth }) {
  if (auth.status === 'loading') return <Skeleton className="h-10 w-32 bg-white/20" />;
  if (auth.status === 'ready') return <AccountMenu user={auth.user} />;
  if (auth.status === 'error') {
    return (
      <Button variant="ghost" className={onDark} onClick={() => auth.retry()}>
        Reload account
      </Button>
    );
  }
  return (
    <>
      <Button asChild variant="ghost" className={onDark}>
        <Link to="/login">Log in</Link>
      </Button>
      <Button
        asChild
        className="hidden bg-saffron text-foreground hover:bg-saffron/85 sm:inline-flex"
      >
        <Link to="/register">Create account</Link>
      </Button>
    </>
  );
}

// Desktop only: a phone has the same links on the home page and in the filters.
function CategoryNav() {
  const { data: categories = [] } = useCategories();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const current = pathname === '/products' ? (params.get('category') ?? '') : null;

  return (
    <nav aria-label="Products" className="hidden border-t border-white/15 md:block">
      <ul className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 py-1.5">
        {[{ slug: '', name: 'All products' }, ...categories].map(({ slug, name }) => (
          <li key={slug} className="shrink-0">
            <Link
              to={productsPath({ category: slug })}
              aria-current={current === slug ? 'page' : undefined}
              className="flex h-9 items-center rounded-lg px-3 text-sm font-medium text-primary-foreground/85 hover:bg-white/15 hover:text-primary-foreground aria-[current=page]:bg-white/15 aria-[current=page]:text-primary-foreground"
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function StoreLayout() {
  const auth = useAuth();
  const session = useSession();
  const { pathname, search } = useLocation();
  const queryClient = useQueryClient();

  // The menu stays mounted while pages change, so it would never ask again by
  // itself: a category the store removed goes at the next page.
  useEffect(() => {
    queryClient.refetchQueries(
      { queryKey: ['categories'], type: 'active', stale: true },
      { cancelRefetch: false },
    );
  }, [queryClient, pathname, search]);

  // The session ended while a public page was open, or just before coming here.
  useEffect(() => {
    if (session) return;
    const ending = getSessionEnding();
    if (ending?.type === 'logout') toast.success('You are logged out');
    if (ending?.type === 'expired') toast.info(ending.message || 'Your session has ended.');
    clearSessionEnding();
  }, [session]);

  // The store is for guests and customers.
  if (isStaff(auth.user)) {
    if (pathname === '/') return <Navigate to="/dashboard" replace />;
    return <ForbiddenPage user={auth.user} />;
  }

  return (
    <div className="flex min-h-svh flex-col">
      <SkipLink />
      <header className="relative z-10 bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
          <Logo />
          <SearchBox className="order-last w-full md:order-none md:w-auto md:max-w-md md:flex-1" />
          <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-2">
            <HeaderActions auth={auth} />
            <CartLink isGuest={auth.status === 'guest'} className={onDark} />
          </div>
        </div>
        <CategoryNav />
      </header>
      <div className="awning" aria-hidden="true" />
      <Main className="flex flex-1 flex-col">
        {/* A customer's public pages need no account, so they do not wait for it. */}
        {auth.status === 'loading' && session?.role !== ROLES.CUSTOMER ? (
          <PageLoader />
        ) : (
          <Outlet />
        )}
      </Main>
      <footer className="border-t bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-5 py-6 text-sm text-muted-foreground">
          <p>Dukkan, a learning project. Orders placed here are not real.</p>
          <p>Prices in Egyptian pounds</p>
        </div>
      </footer>
    </div>
  );
}
