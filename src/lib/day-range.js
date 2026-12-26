import { cairoDay } from './format';

// A range of days in the filters of a list: `from` and `to`, both included, each
// "2026-07-01" or ''.
const readDay = (params, name) => {
  const day = params.get(name) ?? '';
  const isDay = /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(`${day}T00:00:00Z`));
  return isDay ? day : '';
};

export function readDayRange(params) {
  const from = readDay(params, 'from');
  const to = readDay(params, 'to');
  return from && to && from > to ? { from: to, to: from } : { from, to };
}

// One end of the range changed. When it passes the other end, that one follows, so
// the range is never empty and the day that was just typed stays where it is.
export function withDay(filters, name, day) {
  const range = { from: filters.from, to: filters.to, [name]: day };
  if (range.from && range.to && range.from > range.to) return { from: day, to: day };
  return range;
}

// The URL has days, as people think of them; the API wants exact moments.
export const toMoments = ({ from, to }) => ({
  from: from && cairoDay(from).start,
  to: to && cairoDay(to).end,
});
