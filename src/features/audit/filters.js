import { readDayRange, toMoments } from '@/lib/day-range';
import { readId, readOption, readPage } from '@/lib/url-params';
import { FILTER_ACTIONS, FILTER_ENTITIES } from './describe';

export function readFilters(params) {
  const entityId = readId(params, 'entityId');
  const entityType = readOption(params, 'entityType', FILTER_ENTITIES);

  return {
    action: readOption(params, 'action', FILTER_ACTIONS),
    actorId: readId(params, 'actorId'),
    // The two say one thing together: the history of one item.
    entityType: entityId && entityType,
    entityId: entityType && entityId,
    ...readDayRange(params),
    page: readPage(params),
  };
}

export const toApiParams = (filters) => ({ ...filters, ...toMoments(filters) });
