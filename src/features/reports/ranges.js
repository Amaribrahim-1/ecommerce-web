import { readDayRange } from '@/lib/day-range';
import { addDays } from '@/lib/format';

// Days in Cairo, both ends included. `today` is one of them.
export const presets = (today) => [
  { label: 'Last 7 days', from: addDays(today, -6), to: today },
  { label: 'Last 30 days', from: addDays(today, -29), to: today },
  { label: 'This month', from: `${today.slice(0, 8)}01`, to: today },
  { label: 'This year', from: `${today.slice(0, 5)}01-01`, to: today },
];

// The report needs both ends. Without any it is the last 30 days; a missing one
// is filled so that the range is never the wrong way round.
export function readSalesRange(params, today) {
  const { from, to } = readDayRange(params);
  if (!from && !to) return { from: addDays(today, -29), to: today };
  if (!to) return { from, to: from > today ? from : today };
  return { from: from || addDays(to, -29), to };
}
