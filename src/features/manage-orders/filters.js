import { readDayRange, toMoments } from '@/lib/day-range';
import { readOption, readPage } from '@/lib/url-params';
import { emailSchema } from '@/lib/validation';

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

// One box for both: only an email has "@", and no order number does. A part of a
// number is enough, but the API answers a part of an email with a 400.
const ORDER_NUMBER_LENGTH = 21;
const isEmail = (search) => search.includes('@');
export function searchProblem(search) {
  if (isEmail(search)) {
    return emailSchema.safeParse(search).success
      ? null
      : 'Write the whole email, like name@example.com.';
  }
  return search.length > ORDER_NUMBER_LENGTH
    ? `An order number has at most ${ORDER_NUMBER_LENGTH} characters.`
    : null;
}

export function readFilters(params) {
  const search = (params.get('search') ?? '').trim();
  return {
    view: readOption(params, 'view', Object.keys(VIEWS).slice(1)),
    search: searchProblem(search) ? '' : search,
    ...readDayRange(params),
    page: readPage(params),
  };
}

export const viewOf = ({ view }) => VIEWS[view || 'open'];

export function toApiParams({ search, page, ...filters }) {
  const { status, paymentStatus, sort } = viewOf(filters);
  return {
    status,
    paymentStatus,
    sort,
    ...(search && { [isEmail(search) ? 'email' : 'orderNumber']: search }),
    ...toMoments(filters),
    page,
  };
}
