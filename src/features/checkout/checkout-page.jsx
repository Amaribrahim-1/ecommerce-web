import { ArrowLeftIcon, BanknoteIcon, ShoppingBagIcon } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import { PageHeader } from '@/components/shared/page';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAddresses } from '@/features/account/api';
import { useAuth } from '@/features/auth/api';
import { useCart } from '@/features/cart/api';
import { productsPath } from '@/features/catalog/filters';
import { AddressSection } from './address-section';
import { usePlaceOrder, useQuote } from './api';
import { CouponSection } from './coupon-section';
import { isUncertain, readProblem } from './problems';
import { ProblemText, Section } from './section';
import { Summary } from './summary';
import { useTotalChange } from './use-total-change';

function UncertainNotice() {
  return (
    <div className="mb-6 rounded-xl border border-destructive/40 bg-destructive/5 p-5">
      <ProblemText title="We did not get an answer, so your order may have been placed.">
        Look at your orders before you try again.
      </ProblemText>
      <Button asChild variant="outline" className="mt-3">
        <Link to="/account/orders">See your orders</Link>
      </Button>
    </div>
  );
}

function Checkout({ cart, addresses }) {
  const { user } = useAuth();
  const [chosenId, setChosenId] = useState(null);
  const [couponCode, setCouponCode] = useState('');
  const [failure, setFailure] = useState(null);
  const placeOrder = usePlaceOrder();

  // The chosen address can be deleted in another tab: then the default is next.
  const address =
    addresses.find(({ _id }) => _id === chosenId) ??
    addresses.find(({ isDefault }) => isDefault) ??
    addresses[0];
  const request = { addressId: address?._id, ...(couponCode && { couponCode }) };
  const quote = useQuote(request, { enabled: Boolean(address) && cart.items.length > 0 });
  const problem = readProblem(quote.error);
  const total = quote.isPlaceholderData ? undefined : quote.data?.total;
  const change = useTotalChange(`${address?._id} ${couponCode}`, total);

  if (placeOrder.isSuccess) {
    return (
      <Navigate to={`/account/orders/${placeOrder.data._id}`} replace state={{ isNew: true }} />
    );
  }

  const place = async () => {
    setFailure(null);
    try {
      await placeOrder.mutateAsync({ ...request, expectedTotal: total });
    } catch (error) {
      // A refusal means that this page is old. The new quote says what is wrong,
      // or shows the new total to agree to; only without either is the refusal
      // itself shown.
      const fresh = await quote.refetch();
      const isExplained = fresh.error || fresh.data?.total !== total;
      if (isUncertain(error) || !isExplained) setFailure(error);
    }
  };
  const startAgain = (change) => (value) => {
    setFailure(null);
    change(value);
  };

  const notice = failure && isUncertain(failure) && <UncertainNotice />;

  if (cart.items.length === 0 || problem?.type === 'empty') {
    return (
      <>
        {notice}
        <EmptyState
          icon={ShoppingBagIcon}
          title="Your cart is empty"
          action={
            <Button asChild>
              <Link to={productsPath()}>See all products</Link>
            </Button>
          }
        >
          Add something to your cart, then come back to order it.
        </EmptyState>
      </>
    );
  }

  return (
    <>
      {notice}
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_24rem] lg:gap-10">
        <div className="space-y-6">
          <AddressSection
            addresses={addresses}
            selectedId={address?._id}
            onSelect={startAgain(setChosenId)}
            problem={['delivery', 'address'].includes(problem?.type) ? problem : null}
            user={user}
          />
          <CouponSection
            addressId={address?._id}
            code={couponCode}
            coupon={quote.data?.coupon}
            problem={problem?.type === 'coupon' ? problem : null}
            disabled={!quote.data || Boolean(problem)}
            onChange={startAgain(setCouponCode)}
          />
          <Section title="Payment">
            <p className="flex items-center gap-3 text-sm">
              <BanknoteIcon className="size-6 shrink-0 text-primary" aria-hidden="true" />
              Cash on delivery. You pay the courier when your order arrives.
            </p>
          </Section>
        </div>
        <Summary
          cart={cart}
          quote={quote.data}
          isUpdating={quote.isPlaceholderData}
          problem={problem}
          change={change}
          error={failure && !isUncertain(failure) ? readProblem(failure).message : null}
          placing={placeOrder.isPending}
          hasAddress={Boolean(address)}
          onPlace={place}
          onRetry={() => quote.refetch()}
        />
      </div>
    </>
  );
}

export default function CheckoutPage() {
  const cart = useCart();
  const addresses = useAddresses();
  const isReady = cart.data && addresses.data;
  const error = (!cart.data && cart.error) || (!addresses.data && addresses.error);

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 md:py-12">
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-3">
        <Link to="/cart">
          <ArrowLeftIcon /> Back to your cart
        </Link>
      </Button>
      <PageHeader title="Check out" />
      {!isReady && !error && (
        <div
          role="status"
          aria-label="Loading checkout"
          className="grid gap-6 lg:grid-cols-[1fr_24rem] lg:gap-10"
        >
          <Skeleton className="h-80 rounded-xl" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      )}
      {!isReady && error && (
        <ErrorState
          error={error}
          onRetry={() => Promise.all([cart.refetch(), addresses.refetch()])}
        />
      )}
      {isReady && <Checkout cart={cart.data} addresses={addresses.data} />}
    </div>
  );
}
