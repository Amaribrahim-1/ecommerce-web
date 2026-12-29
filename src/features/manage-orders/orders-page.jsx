import { PackageIcon, SearchIcon } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { DayRangeInputs } from '@/components/shared/day-input';
import { PageHeader } from '@/components/shared/page';
import { PagedList } from '@/components/shared/paged-list';
import { EmptyState } from '@/components/shared/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { OrderStatusBadge } from '@/features/orders/order-status-badge';
import { itemsSummary } from '@/features/orders/status';
import { formatDateTime, formatMoney } from '@/lib/format';
import { GOVERNORATES } from '@/lib/governorates';
import { useUrlFilters } from '@/lib/use-url-filters';
import { useStaffOrders } from './api';
import { readFilters, searchProblem, viewOf, VIEWS } from './filters';

const PATH = '/dashboard/orders';

function OrderRow({ order }) {
  const { _id, orderNumber, createdAt, status, paymentStatus, total } = order;
  const { customer, governorate } = order;
  const place = GOVERNORATES[governorate] ?? governorate;
  return (
    <li className="relative grid gap-x-6 gap-y-2 px-5 py-4 first:rounded-t-xl last:rounded-b-xl hover:bg-muted has-[a:focus-visible]:bg-muted md:grid-cols-[minmax(0,1fr)_auto_7rem] md:items-center">
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <h2 className="font-medium">
          <Link to={`${PATH}/${_id}`} className="outline-none after:absolute after:inset-0">
            {`${customer?.name ?? 'Deleted account'}, ${place}`}
          </Link>
        </h2>
        <p className="text-sm">{itemsSummary(order)}</p>
        <p className="text-sm text-muted-foreground tabular-nums">
          {`${orderNumber}, ${formatDateTime(createdAt)}`}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 md:contents">
        <div className="flex flex-wrap gap-2 md:justify-end">
          {status === 'delivered' && paymentStatus === 'pending' && (
            <Badge variant="destructive" className="h-6">
              Cash not confirmed
            </Badge>
          )}
          <OrderStatusBadge status={status} />
        </div>
        <p className="ml-auto font-medium tabular-nums md:text-right">{formatMoney(total)}</p>
      </div>
    </li>
  );
}

function Filters({ filters, onChange }) {
  const [problem, setProblem] = useState(null);
  const onSearch = (event) => {
    event.preventDefault();
    const search = new FormData(event.currentTarget).get('search').trim();
    const found = searchProblem(search);
    setProblem(found);
    if (found) return;
    // The order that someone looks for can be in any state.
    onChange(search ? { search, view: 'all' } : { search });
  };
  return (
    <div className="mb-4 grid grid-cols-2 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_10rem_10rem]">
      <div className="col-span-2 sm:col-span-1">
        <Label htmlFor="orders-view" className="mb-1.5 text-muted-foreground">
          Show
        </Label>
        <NativeSelect
          id="orders-view"
          value={filters.view || 'open'}
          onChange={({ target }) => onChange({ view: target.value === 'open' ? '' : target.value })}
        >
          {Object.entries(VIEWS).map(([view, { label }]) => (
            <NativeSelectOption key={view} value={view}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      {/* The key fills the input again when the back button changes the search. */}
      <form
        key={filters.search}
        role="search"
        onSubmit={onSearch}
        className="col-span-2 sm:col-span-1"
      >
        <Label htmlFor="orders-search" className="mb-1.5 text-muted-foreground">
          Order number or customer email
        </Label>
        <div className="flex gap-2">
          <Input
            id="orders-search"
            type="search"
            name="search"
            autoComplete="off"
            maxLength={254}
            defaultValue={filters.search}
            aria-invalid={Boolean(problem)}
            aria-describedby={problem ? 'orders-search-error' : undefined}
            onChange={() => setProblem(null)}
          />
          <Button
            type="submit"
            variant="outline"
            size="icon"
            className="size-11"
            aria-label="Search"
          >
            <SearchIcon />
          </Button>
        </div>
        <FieldError id="orders-search-error" className="mt-1.5">
          {problem}
        </FieldError>
      </form>
      <DayRangeInputs id="orders" filters={filters} onChange={onChange} />
    </div>
  );
}

export default function OrdersPage() {
  const { filters, change, linkTo } = useUrlFilters(PATH, readFilters);
  const query = useStaffOrders(filters);
  const { data } = query;
  const view = viewOf(filters);
  const isNarrowed = Boolean(filters.search || filters.from || filters.to);

  return (
    <>
      <PageHeader title="Orders">Open an order to see what to do next.</PageHeader>
      <Filters filters={filters} onChange={change} />
      <p role="status" className="mb-4 min-h-5 text-sm text-muted-foreground">
        {data &&
          `${data.total} ${data.total === 1 ? 'order' : 'orders'}, ${
            view.sort.startsWith('-') ? 'newest' : 'oldest'
          } first`}
      </p>
      <PagedList
        query={query}
        items={data?.orders}
        page={filters.page}
        linkTo={linkTo}
        icon={PackageIcon}
        loadingLabel="Loading orders"
        skeletonClassName="h-24"
        renderItem={(order) => <OrderRow key={order._id} order={order} />}
        empty={
          isNarrowed ? (
            <EmptyState
              icon={PackageIcon}
              title="No order matches"
              action={
                <Button asChild variant="outline">
                  <Link to={linkTo({ search: '', from: '', to: '', page: 1 })}>
                    Clear the search and the dates
                  </Link>
                </Button>
              }
            >
              Check the number or the customer's whole email, or choose other days.
            </EmptyState>
          ) : (
            <EmptyState
              icon={PackageIcon}
              title="Nothing here"
              action={
                filters.view !== 'all' && (
                  <Button asChild variant="outline">
                    <Link to={linkTo({ view: 'all', page: 1 })}>Show all orders</Link>
                  </Button>
                )
              }
            >
              {view.empty}
            </EmptyState>
          )
        }
      />
    </>
  );
}
