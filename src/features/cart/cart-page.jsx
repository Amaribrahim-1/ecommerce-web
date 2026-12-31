import { cn } from 'cn';
import { ShoppingBagIcon } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/dialogs';
import { PageHeader } from '@/components/shared/page';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAddresses } from '@/features/account/api';
import { productsPath } from '@/features/catalog/filters';
import { useDeliveryGovernorates } from '@/features/shipping/api';
import { errorMessage } from '@/lib/api-error';
import { formatMoney } from '@/lib/format';
import { countUnits, useAddToCart, useCart, useClearCart, useRemoveFromCart } from './api';
import { CartLine } from './cart-line';
import { lineName } from './line-texts';

const itemsLabel = (count) => `${count} ${count === 1 ? 'item' : 'items'}`;

// The button that was pressed disappears with its line, so the focus would be
// lost. The main region takes it.
const focusPage = () => document.getElementById('main')?.focus({ preventScroll: true });

function ClearDialog({ count, onClose }) {
  const clearCart = useClearCart();
  return (
    <ConfirmDialog
      title="Empty your cart?"
      confirmLabel="Empty cart"
      cancelLabel="Keep them"
      destructive
      // The cart empties at once, so the dialog does not wait for the answer.
      onConfirm={async () => {
        clearCart.mutateAsync().then(
          () => toast.success('Your cart is empty'),
          (error) => toast.error(errorMessage(error)),
        );
      }}
      onClose={onClose}
    >
      <p>{`${itemsLabel(count)} will be removed. You cannot undo it.`}</p>
    </ConfirmDialog>
  );
}

function CartContent({ cart }) {
  const remove = useRemoveFromCart();
  const add = useAddToCart();
  const [clearing, setClearing] = useState(false);

  const good = cart.items.filter(({ issue }) => !issue);
  const problems = cart.items.filter(({ issue }) => issue);

  const onRemove = async (line) => {
    const { variantId, quantity, issue } = line;
    focusPage();
    try {
      await remove.mutateAsync(variantId);
      toast.success(`Removed ${lineName(line)}`, {
        // A line with a problem could not be added again.
        action: !issue && {
          label: 'Undo',
          onClick: () =>
            add
              .mutateAsync({ variantId, quantity, line })
              .catch((error) => toast.error(errorMessage(error))),
        },
      });
    } catch (error) {
      toast.error(`${lineName(line)} is still in your cart. ${errorMessage(error)}`);
    }
  };

  const lines = (items) =>
    items.map((line) => <CartLine key={line.variantId} line={line} onRemove={onRemove} />);

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_20rem] lg:gap-12">
      <div className="space-y-8">
        {problems.length > 0 && (
          <section
            aria-labelledby="problems-title"
            className="rounded-xl border border-dashed border-destructive/50 bg-destructive/5 p-5"
          >
            <h2 id="problems-title" className="font-heading text-lg font-semibold">
              Not in your total
            </h2>
            <p className="mb-5 text-sm text-muted-foreground">
              {problems.length === 1
                ? 'This item cannot be ordered as it is.'
                : 'These items cannot be ordered as they are.'}
            </p>
            <ul className="divide-y divide-destructive/20">{lines(problems)}</ul>
          </section>
        )}
        {good.length > 0 && (
          <section aria-label="Items in your cart" className="rounded-xl border bg-card p-5">
            <ul className="divide-y">{lines(good)}</ul>
          </section>
        )}
        <Button variant="ghost" size="sm" className="-ml-3" onClick={() => setClearing(true)}>
          Empty the cart
        </Button>
      </div>

      <section
        aria-labelledby="summary-title"
        className="rounded-xl border bg-card p-5 lg:sticky lg:top-8"
      >
        <h2 id="summary-title" className="font-heading text-lg font-semibold">
          Summary
        </h2>
        <dl className="mt-4 flex items-baseline justify-between gap-4">
          <dt>{`Subtotal, ${itemsLabel(countUnits(good))}`}</dt>
          <dd
            className={cn(
              'font-heading text-xl font-semibold tabular-nums',
              cart.isUpdating && 'opacity-50',
            )}
            aria-live="polite"
            aria-busy={cart.isUpdating}
          >
            {formatMoney(cart.subtotal)}
          </dd>
        </dl>
        <p className="mt-2 text-sm text-muted-foreground">
          Delivery depends on your governorate and is added at checkout.
        </p>
        {problems.length > 0 ? (
          <p className="mt-4 rounded-lg bg-destructive/5 p-3 text-sm">
            {`To check out, fix or remove ${problems.length === 1 ? 'the item that' : 'the items that'} cannot be ordered.`}
          </p>
        ) : (
          <Button asChild size="lg" className="mt-4 w-full">
            <Link to="/checkout">Check out</Link>
          </Button>
        )}
        <Button asChild variant="outline" className="mt-3 w-full">
          <Link to={productsPath()}>Continue shopping</Link>
        </Button>
      </section>

      {clearing && (
        <ClearDialog count={countUnits(cart.items)} onClose={() => setClearing(false)} />
      )}
    </div>
  );
}

export default function CartPage() {
  const { data: cart, error, refetch } = useCart();
  // Checkout needs these next: asked for now, they are there when it opens.
  useAddresses();
  useDeliveryGovernorates();

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 md:py-12">
      <PageHeader title="Your cart" />
      {!cart && !error && (
        <div
          role="status"
          aria-label="Loading cart"
          className="grid gap-8 lg:grid-cols-[1fr_20rem] lg:gap-12"
        >
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-56 rounded-xl" />
        </div>
      )}
      {!cart && error && <ErrorState error={error} onRetry={refetch} />}
      {cart?.items.length === 0 && (
        <EmptyState
          icon={ShoppingBagIcon}
          title="Your cart is empty"
          action={
            <Button asChild>
              <Link to={productsPath()}>See all products</Link>
            </Button>
          }
        >
          What you add stays here, on every device you log in from.
        </EmptyState>
      )}
      {cart?.items.length > 0 && <CartContent cart={cart} />}
    </div>
  );
}
