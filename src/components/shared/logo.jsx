import { cn } from 'cn';
import { Link } from 'react-router';

export function Logo({ to = '/', className }) {
  return (
    <Link
      to={to}
      className={cn(
        'inline-flex items-center gap-2.5 rounded-md font-heading text-2xl font-bold tracking-tight',
        className,
      )}
    >
      <img src="/favicon.svg" alt="" className="size-8 rounded-lg ring-1 ring-white/25" />
      Dukkan
    </Link>
  );
}
