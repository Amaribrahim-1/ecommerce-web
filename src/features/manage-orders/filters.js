import { readDayRange, toMoments } from '@/lib/day-range';
import { readOption, readPage } from '@/lib/url-params';

// The queue is split by the work that is left. `sort` is the API's: the order
// that waits longest comes first while there is work, the newest one after that.
const OLDEST = 'createdAt';
const NEWEST = '-createdAt';
export const VIEWS = {
  open: {
    label: 'Open orders',
    status: 'pending,accepted,packing,shipped',
    sort: OLDEST,
    empty: 'Every order is delivered or cancelled.',
  },
  pending: { label: 'To confirm', status: 'pending', sort: OLDEST, empty: 'No new orders.' },
  accepted: { label: 'To pack', status: 'accepted', sort: OLDEST, empty: 'Nothing to pack.' },
  packing: { label: 'To ship', status: 'packing', sort: OLDEST, empty: 'Nothing to ship.' },
  shipped: {
    label: 'With the courier',
    status: 'shipped',
    sort: OLDEST,
    empty: 'The courier has no orders now.',
  },
  unpaid: {
    label: 'Cash to confirm',
    status: 'delivered',
    paymentStatus: 'pending',
    sort: OLDEST,
    empty: 'The cash of every delivered order is confirmed.',
  },
  delivered: {
    label: 'Delivered',
    status: 'delivered',
    sort: NEWEST,
    empty: 'No order was delivered.',
  },
  cancelled: {
    label: 'Cancelled',
    status: 'cancelled',
    sort: NEWEST,
    empty: 'No order was cancelled.',
  },
  all: { label: 'All orders', sort: NEWEST, empty: 'Orders show up here as customers place them.' },
};

export function readFilters(params) {
  return {
    view: readOption(params, 'view', Object.keys(VIEWS).slice(1)),
    search: (params.get('search') ?? '').trim().slice(0, 254),
    ...readDayRange(params),
    page: readPage(params),
  };
}

export const viewOf = ({ view }) => VIEWS[view || 'open'];

// One box for both: only an email has "@", and no order number does.
export function toApiParams({ search, page, ...filters }) {
  const { status, paymentStatus, sort } = viewOf(filters);
  return {
    status,
    paymentStatus,
    sort,
    ...(search && { [search.includes('@') ? 'email' : 'orderNumber']: search }),
    ...toMoments(filters),
    page,
  };
}
