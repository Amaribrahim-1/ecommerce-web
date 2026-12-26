import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { DialogActions } from '@/components/shared/dialogs';
import { FormAlert, MoneyField, SelectField, TextField } from '@/components/shared/form';
import { FieldGroup } from '@/components/ui/field';
import { NativeSelectOption } from '@/components/ui/native-select';
import { cairoDayOf, formatMoney } from '@/lib/format';
import { showApiError } from '@/lib/form-errors';
import { useSaveCoupon } from './api';
import { couponSchema, couponWorth, toChanges, toCreateRequest, toFormValues } from './coupon';

const FIELDS = [
  'code',
  'type',
  'value',
  'maxDiscount',
  'minSubtotal',
  'usageLimit',
  'firstDay',
  'lastDay',
];

// The API keeps the offer of a used coupon as it was, so the form does not ask.
function LockedOffer({ coupon }) {
  const { minSubtotal } = coupon;
  return (
    <div className="rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">
      <p className="font-medium">
        {couponWorth(coupon)}
        {minSubtotal > 0 && `, for items worth ${formatMoney(minSubtotal)} or more`}
      </p>
      <p>
        Customers have used it, so the discount and the first day stay as they are. For another
        offer, stop this coupon and add a new one.
      </p>
    </div>
  );
}

export function CouponForm({ coupon, onSaved, onCancel }) {
  const saveCoupon = useSaveCoupon();
  const [today] = useState(() => cairoDayOf(Date.now()));
  const isUsed = coupon?.usedCount > 0;
  const form = useForm({
    resolver: zodResolver(couponSchema({ coupon, today })),
    defaultValues: toFormValues(coupon, today),
  });
  const isPercent = useWatch({ control: form.control, name: 'type' }) === 'percent';

  const onSubmit = form.handleSubmit(async (values) => {
    const body = coupon ? toChanges(coupon, values) : toCreateRequest(values);
    if (Object.keys(body).length === 0) {
      onSaved(coupon.code);
      return;
    }
    try {
      await saveCoupon.mutateAsync({ id: coupon?._id, body });
      onSaved(values.code);
    } catch (error) {
      showApiError(error, {
        setError: form.setError,
        fields: FIELDS,
        rename: { startsAt: 'firstDay', expiresAt: 'lastDay' },
        conflicts: [
          [
            /usage limit cannot be lower/i,
            'usageLimit',
            'It is already used more times than this.',
          ],
          [
            /already been used/i,
            'root',
            'A customer has just used this coupon, so its discount and first day cannot change any more. Close this window and open it again.',
          ],
          [/\bcode\b/i, 'code', 'There is already a coupon with this code.'],
        ],
      });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <FieldGroup>
        <FormAlert form={form} />
        {!coupon && (
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <TextField
              form={form}
              name="code"
              label="Code"
              hint="What customers type, like SAVE10."
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={20}
              className="[&_input]:uppercase"
            />
            <SelectField form={form} name="type" label="Kind of discount">
              <NativeSelectOption value="percent">Percentage of the items</NativeSelectOption>
              <NativeSelectOption value="fixed">Fixed amount</NativeSelectOption>
            </SelectField>
          </div>
        )}
        {isUsed ? (
          <LockedOffer coupon={coupon} />
        ) : (
          <div className="grid items-start gap-4 sm:grid-cols-2">
            {isPercent ? (
              <TextField
                form={form}
                name="value"
                label="Percentage"
                hint="From 1 to 100."
                inputMode="numeric"
                autoComplete="off"
              />
            ) : (
              <MoneyField form={form} name="value" label="Amount" />
            )}
            {isPercent && (
              <MoneyField
                form={form}
                name="maxDiscount"
                label="Largest discount"
                hint="Empty means no limit."
              />
            )}
            <MoneyField
              form={form}
              name="minSubtotal"
              label="Smallest order"
              hint="Items only, without delivery. Empty means any order."
            />
          </div>
        )}
        <div className="grid items-start gap-4 sm:grid-cols-2">
          {!isUsed && <TextField form={form} name="firstDay" label="First day" type="date" />}
          <TextField
            form={form}
            name="lastDay"
            label="Last day"
            type="date"
            hint="It works until the end of this day."
          />
          <TextField
            form={form}
            name="usageLimit"
            label="How many times it can be used"
            hint="By all customers together. Empty means no limit."
            inputMode="numeric"
            autoComplete="off"
          />
        </div>
        <DialogActions
          pending={saveCoupon.isPending}
          submitLabel={coupon ? 'Save changes' : 'Add coupon'}
          onCancel={onCancel}
        />
      </FieldGroup>
    </form>
  );
}
