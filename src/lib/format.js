// The only place where money and dates become text.
const money = new Intl.NumberFormat('en-EG', {
  style: 'currency',
  currency: 'EGP',
  currencyDisplay: 'code',
  trailingZeroDisplay: 'stripIfInteger',
});

const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'Africa/Cairo' });
const dateTime = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Africa/Cairo',
});

// Integer piasters in, "EGP 1,250.50" out.
export const formatMoney = (piasters) => money.format(piasters / 100).replace(/\u00a0/g, ' ');
export const formatDate = (iso) => date.format(new Date(iso));
export const formatDateTime = (iso) => dateTime.format(new Date(iso));
