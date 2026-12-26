import { TicketPercentIcon } from 'lucide-react';
import { useState } from 'react';
import { SubmitButton } from '@/components/shared/form';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatMoney } from '@/lib/format';
import { DemoCoupons } from '@/mocks/demo-ui';
import { useTryCoupon } from './api';
import { readProblem } from './problems';
import { Section } from './section';

const COUPON_CODE_MAX = 20; // From coupon.constants.js in the backend.

const worth = ({ type, value }) =>
  type === 'percent' ? `${value}% off` : `${formatMoney(value)} off`;

function CouponForm({ addressId, disabled, onApply }) {
  const tryCoupon = useTryCoupon();
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);

  const onSubmit = async (event) => {
    event.preventDefault();
    const couponCode = code.trim().toUpperCase();
    if (!couponCode) {
      setError('Write the code first.');
      return;
    }
    setError(null);
    try {
      await tryCoupon.mutateAsync({ addressId, couponCode });
      onApply(couponCode);
    } catch (failure) {
      const problem = readProblem(failure);
      setError(problem.message ?? 'Your cart has changed. Fix it first, then try the code again.');
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate>
      <Label htmlFor="coupon">Coupon code</Label>
      <div className="mt-2 flex max-w-sm gap-2">
        <Input
          id="coupon"
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
            setError(null);
          }}
          maxLength={COUPON_CODE_MAX}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="uppercase"
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'coupon-error' : undefined}
        />
        <SubmitButton
          variant="outline"
          className="h-11"
          pending={tryCoupon.isPending}
          disabled={disabled || tryCoupon.isPending}
        >
          Apply
        </SubmitButton>
      </div>
      <FieldError id="coupon-error" className="mt-2">
        {error}
      </FieldError>
    </form>
  );
}

// `coupon` is the one inside the quote; `code` is the one that was applied. They
// differ while the quote is on its way, and when the code stopped working.
export function CouponSection({ addressId, code, coupon, problem, disabled, onChange }) {
  return (
    <Section title="Coupon">
      {code ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm">
            <TicketPercentIcon className="size-5 text-primary" aria-hidden="true" />
            <span role="status">
              <strong className="font-semibold">{code}</strong>
              {!problem && coupon && ` is applied: ${worth(coupon)}`}
            </span>
          </p>
          <Button variant="outline" size="sm" onClick={() => onChange('')}>
            Remove coupon
          </Button>
        </div>
      ) : (
        <CouponForm addressId={addressId} disabled={disabled} onApply={onChange} />
      )}
      {problem && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {`${problem.message} Remove it to continue without a discount.`}
        </p>
      )}
      {import.meta.env.DEV && <DemoCoupons />}
    </Section>
  );
}
