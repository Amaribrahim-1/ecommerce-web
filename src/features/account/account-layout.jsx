import { KeyRoundIcon, MapPinIcon, PackageIcon, UserIcon } from 'lucide-react';
import { NavLink, Outlet } from 'react-router';

const links = [
  { to: '/account', end: true, label: 'Profile', icon: UserIcon },
  { to: '/account/orders', label: 'Orders', icon: PackageIcon },
  { to: '/account/addresses', label: 'Addresses', icon: MapPinIcon },
  { to: '/account/password', label: 'Password', icon: KeyRoundIcon },
];

export default function AccountLayout() {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6 px-5 py-8 md:grid-cols-[13rem_1fr] md:gap-10 md:py-12">
      <nav aria-label="Account" className="-mx-1 overflow-x-auto p-1">
        <ul className="flex gap-1 md:flex-col">
          {links.map(({ to, end, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className="flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground aria-[current=page]:bg-secondary aria-[current=page]:text-secondary-foreground"
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0">
        <Outlet />
      </div>
    </div>
  );
}
