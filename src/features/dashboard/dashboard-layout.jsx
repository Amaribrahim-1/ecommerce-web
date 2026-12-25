import { KeyRoundIcon, LayoutDashboardIcon, LogOutIcon, MenuIcon, UserIcon } from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { Logo } from '@/components/shared/logo';
import { Main, SkipLink } from '@/components/shared/page';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useAuth } from '@/features/auth/api';
import { ROLE_LABELS } from '@/lib/roles';
import { endSession } from '@/lib/session';
import { sectionsFor } from './sections';

const overview = [{ to: '/dashboard', end: true, title: 'Overview', icon: LayoutDashboardIcon }];
const account = [
  { to: '/dashboard/profile', title: 'Your profile', icon: UserIcon },
  { to: '/dashboard/password', title: 'Password', icon: KeyRoundIcon },
];

const item =
  'flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-white/80 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-3 focus-visible:ring-white/60 aria-[current=page]:bg-white/15 aria-[current=page]:text-white';

function SidebarContent({ user, onNavigate }) {
  const groups = [overview, sectionsFor(user.role).filter(({ to }) => to), account];
  return (
    <div className="flex flex-1 flex-col gap-6">
      <nav aria-label="Dashboard" className="flex-1 divide-y divide-white/20">
        {groups
          .filter((links) => links.length > 0)
          .map((links) => (
            <ul key={links[0].to} className="space-y-1 py-3 first:pt-0">
              {links.map(({ to, end, title, icon: Icon }) => (
                <li key={to}>
                  <NavLink to={to} end={end} onClick={onNavigate} className={item}>
                    <Icon className="size-4" aria-hidden="true" />
                    {title}
                  </NavLink>
                </li>
              ))}
            </ul>
          ))}
      </nav>
      <div className="border-t border-white/20 pt-4">
        <p className="truncate px-3 font-medium">{user.name}</p>
        <p className="mb-2 px-3 text-sm text-white/75">{ROLE_LABELS[user.role]}</p>
        <button type="button" className={item} onClick={() => endSession()}>
          <LogOutIcon className="size-4" aria-hidden="true" /> Log out
        </button>
      </div>
    </div>
  );
}

export default function DashboardLayout() {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[16rem_1fr]">
      <SkipLink />
      <aside className="sticky top-0 hidden h-svh flex-col gap-8 overflow-y-auto bg-primary px-4 py-6 text-primary-foreground lg:flex">
        <Logo to="/dashboard" className="px-3" />
        <SidebarContent user={user} />
      </aside>

      <header className="sticky top-0 z-20 flex h-16 items-center justify-between bg-primary px-4 text-primary-foreground lg:hidden">
        <Logo to="/dashboard" />
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Open menu"
              className="text-primary-foreground hover:bg-white/15 hover:text-primary-foreground"
            >
              <MenuIcon />
            </Button>
          </SheetTrigger>
          <SheetContent className="overflow-y-auto bg-primary p-4 text-primary-foreground">
            <SheetHeader className="p-0 px-3 pt-2">
              <SheetTitle className="text-primary-foreground">Menu</SheetTitle>
              <SheetDescription className="sr-only">Dashboard pages and log out</SheetDescription>
            </SheetHeader>
            <SidebarContent user={user} onNavigate={() => setMenuOpen(false)} />
          </SheetContent>
        </Sheet>
      </header>

      <Main className="min-w-0 px-5 py-8 lg:px-10 lg:py-10">
        <div className="mx-auto max-w-5xl">
          <Outlet />
        </div>
      </Main>
    </div>
  );
}
