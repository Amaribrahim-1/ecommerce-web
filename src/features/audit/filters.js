import { cairoDay } from '@/lib/format';
import { readId, readOption, readPage } from '@/lib/url-params';
import { ACTION_LABELS, ENTITY_LABELS } from './describe';

const isDay = (value) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

export function readFilters(params) {
  const entityId = readId(params, 'entityId');
  const entityType = readOption(params, 'entityType', Object.keys(ENTITY_LABELS));
  let from = isDay(params.get('from')) ? params.get('from') : '';
  let to = isDay(params.get('to')) ? params.get('to') : '';
  if (from && to && from > to) [from, to] = [to, from];

  return {
    action: readOption(params, 'action', Object.keys(ACTION_LABELS)),
    actorId: readId(params, 'actorId'),
    // The two say one thing together: the history of one item.
    entityType: entityId && entityType,
    entityId: entityType && entityId,
    from,
    to,
    page: readPage(params),
  };
}

// One end of the range changed. When it passes the other end, that one follows, so
// the range is never empty and the day that was just typed stays where it is.
export function withDay(filters, name, day) {
  const range = { from: filters.from, to: filters.to, [name]: day };
  if (range.from && range.to && range.from > range.to) return { from: day, to: day };
  return range;
}

// The URL has days, as people think of them; the API wants exact moments.
export const toApiParams = ({ from, to, ...filters }) => ({
  ...filters,
  from: from && cairoDay(from).start,
  to: to && cairoDay(to).end,
});
