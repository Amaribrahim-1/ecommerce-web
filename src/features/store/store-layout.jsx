import { ChevronDownIcon, KeyRoundIcon, LogOutIcon, MapPinIcon, UserIcon } from 'lucide-react';
import { useEffect } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router';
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
import { isStaff } from '@/lib/roles';
import { clearSessionEnding, endSession, getSessionEnding, useSession } from '@/lib/session';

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

export default function StoreLayout() {
  const auth = useAuth();
  const session = useSession();
  const { pathname } = useLocation();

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
        <div className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-4 px-5">
          <Logo />
          <div className="flex min-w-0 items-center gap-2">
            <HeaderActions auth={auth} />
          </div>
        </div>
      </header>
      <div className="awning" aria-hidden="true" />
      <Main className="flex flex-1 flex-col">
        {auth.status === 'loading' ? <PageLoader /> : <Outlet />}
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
