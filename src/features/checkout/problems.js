import { errorMessage } from '@/lib/api-error';
import { formatMoney, parsePounds } from '@/lib/format';
import { GOVERNORATES } from '@/lib/governorates';

// Why the API refused to price or to place the order. There is no code in the
// answer, only a sentence (see docs/api-gaps.md), so the words decide where on
// the page the reason is shown. An unknown one is still shown, as it is.
export function readProblem(error) {
  if (!error) return null;
  const { status, message, details = [] } = error;

  if (status === 409 && details.some(({ issue }) => issue))
    return { type: 'lines', lines: details };
  if (status === 409 && /cart is empty/i.test(message)) return { type: 'empty' };
  if (status === 409 && /do not deliver/i.test(message)) {
    const code = /do not deliver to (\w+)/i.exec(message)?.[1];
    const place = GOVERNORATES[code] ?? 'this governorate';
    return { type: 'delivery', message: `We do not deliver to ${place} yet.` };
  }
  if (status === 404 && /address/i.test(message)) {
    return { type: 'address', message: 'This address was deleted. Choose another one.' };
  }
  const field = status === 400 && details.find(({ path }) => path === 'couponCode');
  if (field) return { type: 'coupon', message: field.message };
  if ((status === 404 || status === 409) && /coupon/i.test(message)) {
    return { type: 'coupon', message: couponMessage(message) };
  }
  return { type: 'other', message: errorMessage(error) };
}

const COUPON_TEXTS = [
  [/does not exist/i, 'There is no coupon with this code. Check the spelling.'],
  [/not active/i, 'This coupon has been stopped.'],
  [/not started/i, 'This coupon has not started yet.'],
  [/expired/i, 'This coupon has expired.'],
  [/usage limit/i, 'This coupon has been used up.'],
];

function couponMessage(message) {
  const known = COUPON_TEXTS.find(([pattern]) => pattern.test(message));
  if (known) return known[1];
  const smallest = /at least ([\d.]+) EGP/i.exec(message)?.[1];
  if (smallest)
    return `This coupon needs items worth ${formatMoney(parsePounds(smallest))} or more.`;
  return message;
}

// No answer, or a crash on the server: the order may have been placed anyway.
export const isUncertain = ({ status }) => !status || status >= 500;
