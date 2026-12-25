import { ShoppingBagIcon } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { countUnits, useCart } from './api';

export function CartLink({ isGuest, className }) {
  const { data: cart } = useCart();
  const count = cart ? countUnits(cart.items) : 0;
  const target = isGuest
    ? { to: '/login', state: { from: '/cart', notice: 'Log in to see your cart.' } }
    : { to: '/cart' };

  return (
    <Button asChild variant="ghost" size="icon" className={`relative ${className}`}>
      <Link
        {...target}
        aria-label={count ? `Cart, ${count} ${count === 1 ? 'item' : 'items'}` : 'Cart'}
      >
        <ShoppingBagIcon className="size-5" />
        {count > 0 && (
          <span className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-saffron px-1 text-xs font-semibold text-foreground tabular-nums">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </Link>
    </Button>
  );
}
