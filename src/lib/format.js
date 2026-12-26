// The only place where money and dates become text, and where text that a
// person typed becomes money or a moment in time.
const money = new Intl.NumberFormat('en-EG', {
  style: 'currency',
  currency: 'EGP',
  currencyDisplay: 'code',
  trailingZeroDisplay: 'stripIfInteger',
});

const TIME_ZONE = 'Africa/Cairo';
const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: TIME_ZONE });
const dateTime = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: TIME_ZONE,
});

// Integer piasters in, "EGP 1,250.50" out.
export const formatMoney = (piasters) => money.format(piasters / 100).replace(/\u00a0/g, ' ');
export const formatDate = (iso) => date.format(new Date(iso));
export const formatDateTime = (iso) => dateTime.format(new Date(iso));

// "1,250.50" in, 125050 out; null when it is not an amount. The digits are read
// as text, because 19.99 * 100 is not 1999 in floating point. A comma counts
// only between thousands: "1,5" could mean 1.5, so it is refused.
export function parsePounds(text) {
  const plain = text.trim().replace(/,(?=\d{3}(?:[,.]|$))/g, '');
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(plain);
  return match ? Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0')) : null;
}

// 125050 in, "1250.50" out: what goes back into an input.
export function toPounds(piasters) {
  const rest = piasters % 100;
  const pounds = String((piasters - rest) / 100);
  return rest ? `${pounds}.${String(rest).padStart(2, '0')}` : pounds;
}

const offsetName = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  timeZoneName: 'longOffset',
});

// How far Cairo is ahead of UTC at that moment, in milliseconds: "GMT+03:00".
function cairoOffset(time) {
  const { value } = offsetName.formatToParts(time).find(({ type }) => type === 'timeZoneName');
  const [, hours, minutes] = /(\d{2}):(\d{2})/.exec(value);
  return (Number(hours) * 60 + Number(minutes)) * 60_000;
}

// The day in Cairo at that moment: "2026-07-01", as a date input wants it.
const isoDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
export const cairoDayOf = (time) => isoDay.format(new Date(time));

const DAY = 24 * 60 * 60_000;

export const addDays = (day, count) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + count * DAY).toISOString().slice(0, 10);

// The offset is read twice: summer time starts and ends at midnight in Cairo, so
// the first answer can belong to the other side of the change.
function startOfDay(utcMidnight) {
  const guess = utcMidnight - cairoOffset(utcMidnight);
  return utcMidnight - cairoOffset(guess);
}

// The first and the last moment of a day in Cairo ("2026-07-01"), as UTC ISO.
export function cairoDay(day) {
  const utcMidnight = Date.parse(`${day}T00:00:00Z`);
  return {
    start: new Date(startOfDay(utcMidnight)).toISOString(),
    end: new Date(startOfDay(utcMidnight + DAY) - 1).toISOString(),
  };
}
