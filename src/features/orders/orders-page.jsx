import { PackageIcon } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/shared/page';
import { Pagination } from '@/components/shared/pagination';
import { Rows, RowsSkeleton } from '@/components/shared/rows';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { productsPath } from '@/features/catalog/filters';
import { formatDate, formatMoney } from '@/lib/format';
import { readOption, readPage } from '@/lib/url-params';
import { useUrlFilters } from '@/lib/use-url-filters';
import { useOrders } from './api';
import { OrderStatusBadge } from './order-status-badge';
import { itemsSummary, STATUS_LABELS } from './status';

const readFilters = (params) => ({
  status: readOption(params, 'status', Object.keys(STATUS_LABELS)),
  page: readPage(params),
});

function OrderRow({ order }) {
  const { _id, orderNumber, createdAt, status, total, items } = order;
  return (
    <li className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-4 first:rounded-t-xl last:rounded-b-xl hover:bg-muted has-[a:focus-visible]:bg-muted">
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <h2 className="font-medium">
          <Link to={`/account/orders/${_id}`} className="outline-none after:absolute after:inset-0">
            {itemsSummary(items)}
          </Link>
        </h2>
        <p className="text-sm text-muted-foreground">
          {`${formatDate(createdAt)}, ${orderNumber}`}
        </p>
      </div>
      <div className="flex items-center gap-4 max-sm:w-full max-sm:justify-between">
        <OrderStatusBadge status={status} />
        <p className="text-right font-medium tabular-nums sm:w-28">{formatMoney(total)}</p>
      </div>
    </li>
  );
}

export default function OrdersPage() {
  const { filters, change, linkTo } = useUrlFilters('/account/orders', readFilters);
  const { data, error, refetch, isPlaceholderData } = useOrders(filters);

  return (
    <>
      <PageHeader title="Your orders" />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <NativeSelect
          aria-label="Status"
          className="w-full sm:w-56"
          value={filters.status}
          onChange={(event) => change({ status: event.target.value })}
        >
          <NativeSelectOption value="">All orders</NativeSelectOption>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <NativeSelectOption key={value} value={value}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <p role="status" className="text-sm text-muted-foreground">
          {data && `${data.total} ${data.total === 1 ? 'order' : 'orders'}`}
        </p>
      </div>

      {!data && !error && <RowsSkeleton label="Loading orders" />}
      {!data && error && <ErrorState error={error} onRetry={refetch} />}
      {data?.orders.length > 0 && (
        <div aria-busy={isPlaceholderData} className={isPlaceholderData ? 'opacity-60' : undefined}>
          <Rows>
            {data.orders.map((order) => (
              <OrderRow key={order._id} order={order} />
            ))}
          </Rows>
          <Pagination
            page={filters.page}
            totalPages={data.totalPages}
            toPage={(page) => linkTo({ page })}
          />
        </div>
      )}
      {data?.orders.length === 0 && data.total > 0 && (
        <EmptyState
          icon={PackageIcon}
          title="There is no such page"
          action={
            <Button asChild variant="outline">
              <Link to={linkTo({ page: 1 })}>Go to the first page</Link>
            </Button>
          }
        >
          The list is shorter than that.
        </EmptyState>
      )}
      {data?.total === 0 &&
        (filters.status ? (
          <EmptyState
            icon={PackageIcon}
            title="No orders with this status"
            action={
              <Button asChild variant="outline">
                <Link to="/account/orders">Show all orders</Link>
              </Button>
            }
          >
            {`None of your orders is "${STATUS_LABELS[filters.status].toLowerCase()}" now.`}
          </EmptyState>
        ) : (
          <EmptyState
            icon={PackageIcon}
            title="No orders yet"
            action={
              <Button asChild>
                <Link to={productsPath()}>See all products</Link>
              </Button>
            }
          >
            After you place an order, you can follow it here until it reaches your door.
          </EmptyState>
        ))}
    </>
  );
}
