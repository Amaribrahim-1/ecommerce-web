import { cn } from 'cn';
import { Link } from 'react-router';
import { SubmitButton } from '@/components/shared/form';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { describeIssue, lineName } from '@/features/cart/line-texts';
import { OrderLines, OrderTotals } from '@/features/orders/order-lines';
import { formatMoney } from '@/lib/format';
import { ProblemText } from './section';

// The refusal names the lines by id; the cart knows what they are.
function LinesProblem({ lines, cart }) {
  return (
    <div className="space-y-3">
      <ProblemText title="Some items cannot be ordered as they are." />
      <ul className="space-y-2 text-sm">
        {lines.map((line) => {
          const inCart = cart.items.find(({ variantId }) => variantId === line.variantId) ?? {};
          const { title, text } = describeIssue({ ...inCart, ...line });
          return (
            <li key={line.variantId}>
              <p className="font-medium">{lineName(inCart)}</p>
              <p className="text-muted-foreground">{`${title}. ${text}`}</p>
            </li>
          );
        })}
      </ul>
      <Button asChild className="w-full">
        <Link to="/cart">Fix it in your cart</Link>
      </Button>
    </div>
  );
}

const ELSEWHERE = {
  delivery: 'Choose an address that we deliver to, and the total shows here.',
  address: 'Choose another address, and the total shows here.',
  coupon: 'Remove the coupon that does not work, and the total shows here.',
};

// The total takes the server a moment. The cart is known already, so what is
// being bought shows meanwhile.
function Waiting({ cart }) {
  const known = cart && !cart.isUpdating;
  return (
    <div role="status" aria-label="Working out the total" className="space-y-4">
      {known ? (
        <>
          <div className="-mt-3 border-b">
            <OrderLines items={cart.items.filter(({ issue }) => !issue)} />
          </div>
          <p className="flex items-baseline justify-between gap-4 text-sm">
            <span>Subtotal</span>
            <span className="tabular-nums">{formatMoney(cart.subtotal)}</span>
          </p>
        </>
      ) : (
        <Skeleton className="h-24" />
      )}
      <p className="text-sm text-muted-foreground">Working out delivery and the total…</p>
      <Skeleton className="h-8" />
      <Skeleton className="h-12" />
    </div>
  );
}

export function Summary({
  cart,
  quote,
  isUpdating,
  problem,
  change,
  error,
  placing,
  hasAddress,
  onPlace,
  onRetry,
}) {
  let content;
  if (!hasAddress) {
    content = <p className="text-sm text-muted-foreground">Add an address to see the total.</p>;
  } else if (problem?.type === 'lines') {
    content = <LinesProblem lines={problem.lines} cart={cart} />;
  } else if (problem?.type === 'other') {
    content = (
      <div className="space-y-3">
        <ProblemText title="We could not work out the total.">{problem.message}</ProblemText>
        <Button variant="outline" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  } else if (problem) {
    content = <p className="text-sm text-muted-foreground">{ELSEWHERE[problem.type]}</p>;
  } else if (!quote) {
    content = <Waiting cart={cart} />;
  } else {
    content = (
      <>
        <div aria-busy={isUpdating} className={cn(isUpdating && 'opacity-60')}>
          <div className="-mt-3 mb-4 border-b">
            <OrderLines items={quote.items} />
          </div>
          <OrderTotals {...quote} />
        </div>
        {change && (
          <div role="alert" className="mt-4 rounded-lg bg-saffron/25 p-3 text-sm">
            <p className="font-semibold">
              {`The total changed from ${formatMoney(change.from)} to ${formatMoney(change.to)}.`}
            </p>
            <ul className="my-2 list-disc space-y-1 pl-5 [overflow-wrap:anywhere] tabular-nums">
              {change.details.map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
            <p>Nothing is ordered yet.</p>
          </div>
        )}
        {error && <ProblemText className="mt-4" title={error} />}
        <SubmitButton
          type="button"
          size="lg"
          className="mt-4 w-full"
          pending={placing}
          disabled={placing || isUpdating}
          onClick={onPlace}
        >
          {`${change ? 'Accept and order' : 'Place order'}, ${formatMoney(quote.total)}`}
        </SubmitButton>
        <p className="mt-3 text-sm text-muted-foreground">
          You pay in cash when it arrives. You can cancel until we start packing.
        </p>
      </>
    );
  }

  return (
    <section
      aria-labelledby="order-title"
      className="rounded-xl border bg-card p-5 lg:sticky lg:top-8"
    >
      <h2 id="order-title" className="mb-4 font-heading text-lg font-semibold">
        Your order
      </h2>
      {content}
    </section>
  );
}
