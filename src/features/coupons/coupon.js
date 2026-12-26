import { z } from 'zod';
import {
  addDays,
  cairoDay,
  cairoDayOf,
  formatDate,
  formatDateTime,
  formatMoney,
  parsePounds,
  toPounds,
} from '@/lib/format';

// The limits are from coupon.constants.js in the backend.

// Where a coupon stands now. Only for showing it: the API decides at checkout.
export function couponState({ isActive, startsAt, expiresAt, usageLimit, usedCount }, now) {
  if (now >= Date.parse(expiresAt)) return 'expired';
  if (!isActive) return 'stopped';
  if (now < Date.parse(startsAt)) return 'scheduled';
  if (usageLimit && usedCount >= usageLimit) return 'used-up';
  return 'active';
}

export const STATE_LABELS = {
  active: 'Working now',
  scheduled: 'Not started',
  'used-up': 'Used up',
  stopped: 'Stopped',
  expired: 'Expired',
};

export function couponWorth({ type, value, maxDiscount }) {
  if (type === 'fixed') return `${formatMoney(value)} off`;
  return `${value}% off${maxDiscount ? `, up to ${formatMoney(maxDiscount)}` : ''}`;
}

export const couponUses = ({ usedCount, usageLimit }) =>
  usageLimit
    ? `Used ${usedCount} of ${usageLimit} times`
    : `Used ${usedCount} ${usedCount === 1 ? 'time' : 'times'}, no limit`;

// `expiresAt` is the first moment without the coupon. The form ends a coupon at
// midnight, so its last day is the day before; a time set elsewhere is shown.
const lastDayOf = (expiresAt) => cairoDayOf(Date.parse(expiresAt) - 1);
const isMidnight = (iso) => cairoDay(cairoDayOf(iso)).start === new Date(iso).toISOString();

export function couponDates({ startsAt, expiresAt }) {
  const start = isMidnight(startsAt) ? formatDate(startsAt) : formatDateTime(startsAt);
  const end = isMidnight(expiresAt)
    ? formatDate(cairoDay(lastDayOf(expiresAt)).start)
    : formatDateTime(expiresAt);
  return `${start} to ${end}`;
}

// The form ---------------------------------------------------------------

const EMPTY = {
  code: '',
  type: 'percent',
  value: '',
  maxDiscount: '',
  minSubtotal: '',
  usageLimit: '',
  firstDay: '',
  lastDay: '',
};

export function toFormValues(coupon, today) {
  if (!coupon) return { ...EMPTY, firstDay: today };
  const { code, type, value, maxDiscount, minSubtotal, usageLimit, startsAt, expiresAt } = coupon;
  return {
    code,
    type,
    value: type === 'fixed' ? toPounds(value) : String(value),
    maxDiscount: maxDiscount ? toPounds(maxDiscount) : '',
    minSubtotal: minSubtotal ? toPounds(minSubtotal) : '',
    usageLimit: usageLimit ? String(usageLimit) : '',
    firstDay: cairoDayOf(startsAt),
    lastDay: lastDayOf(expiresAt),
  };
}

const optionalPounds = z
  .string()
  .trim()
  .refine((text) => text === '' || parsePounds(text) !== null, {
    error: 'Write an amount in pounds, like 250 or 250.50',
  });
const day = (error) => z.string().min(1, { error });

// `coupon` is the one being edited. `today` is a day in Cairo.
export const couponSchema = ({ coupon, today }) => {
  const original = toFormValues(coupon, today);
  return z
    .object({
      code: z
        .string()
        .trim()
        .toUpperCase()
        .min(3, { error: 'Code must be at least 3 characters long' })
        .max(20, { error: 'Code must be at most 20 characters long' })
        .regex(/^[A-Z0-9]+$/, {
          error: 'Use English letters and digits only, like SAVE10',
        }),
      type: z.enum(['percent', 'fixed']),
      value: z.string().trim(),
      maxDiscount: z.string().trim(),
      minSubtotal: optionalPounds,
      usageLimit: z
        .string()
        .trim()
        .regex(/^([1-9]\d{0,8})?$/, { error: 'Write a whole number, at least 1' }),
      firstDay: day('Choose the first day'),
      lastDay: day('Choose the last day'),
    })
    .superRefine((values, ctx) => {
      const issue = (path, message) => ctx.addIssue({ code: 'custom', path: [path], message });
      const { type, value, usageLimit, firstDay, lastDay } = values;
      if (type === 'percent' && !/^([1-9]\d?|100)$/.test(value)) {
        issue('value', 'Write a whole number from 1 to 100');
      }
      if (type === 'fixed' && !parsePounds(value)) {
        issue('value', 'Write an amount in pounds, like 50');
      }
      // A fixed amount has no such input, so what was typed in it does not count.
      if (type === 'percent' && values.maxDiscount && !parsePounds(values.maxDiscount)) {
        issue('maxDiscount', 'Write an amount in pounds, or leave it empty for no limit');
      }
      if (firstDay && lastDay && lastDay < firstDay) {
        issue('lastDay', 'The last day is before the first day');
      } else if (lastDay && lastDay !== original.lastDay && lastDay < today) {
        issue('lastDay', 'This day is over. To end the coupon now, use Stop.');
      }
      if (coupon && usageLimit && Number(usageLimit) < coupon.usedCount) {
        issue('usageLimit', `It is already used ${coupon.usedCount} times`);
      }
    });
};

const startOf = (firstDay) => cairoDay(firstDay).start;
const endOf = (lastDay) => cairoDay(addDays(lastDay, 1)).start;

const amounts = ({ type, value, maxDiscount, minSubtotal, usageLimit }) => ({
  value: type === 'fixed' ? parsePounds(value) : Number(value),
  // Only a percentage can have a largest discount.
  maxDiscount: type === 'percent' && maxDiscount ? parsePounds(maxDiscount) : null,
  minSubtotal: minSubtotal ? parsePounds(minSubtotal) : 0,
  usageLimit: usageLimit ? Number(usageLimit) : null,
});

export function toCreateRequest(values) {
  const { value, maxDiscount, minSubtotal, usageLimit } = amounts(values);
  return {
    code: values.code,
    type: values.type,
    value,
    minSubtotal,
    ...(maxDiscount && { maxDiscount }),
    ...(usageLimit && { usageLimit }),
    startsAt: startOf(values.firstDay),
    expiresAt: endOf(values.lastDay),
  };
}

// Only what changed. A date is compared as a day, so an hour that was set
// elsewhere stays as it is until someone chooses another day.
export function toChanges(coupon, values) {
  const before = toFormValues(coupon);
  const changes = Object.fromEntries(
    Object.entries(amounts(values)).filter(([field, next]) => next !== (coupon[field] ?? null)),
  );
  if (values.firstDay !== before.firstDay) changes.startsAt = startOf(values.firstDay);
  if (values.lastDay !== before.lastDay) changes.expiresAt = endOf(values.lastDay);
  return changes;
}
