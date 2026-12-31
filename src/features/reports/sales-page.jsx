import { cn } from 'cn';
import { PackageIcon } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { DayRangeInputs } from '@/components/shared/day-input';
import { PageHeader } from '@/components/shared/page';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Skeleton } from '@/components/ui/skeleton';
import { STATUS_LABELS } from '@/features/orders/status';
import { cairoDay, cairoDayOf, formatDate, formatMoney } from '@/lib/format';
import { toQuery } from '@/lib/url-params';
import { useUrlFilters } from '@/lib/use-url-filters';
import { useSales } from './api';
import { presets, readSalesRange } from './ranges';

const PATH = '/dashboard/sales';

function Figure({ label, value, children, className }) {
  return (
    <div className={cn('rounded-xl border bg-card p-5', className)}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd>
        <span className="block text-2xl font-semibold [overflow-wrap:anywhere]">{value}</span>
        <span className="text-sm text-muted-foreground">{children}</span>
      </dd>
    </div>
  );
}

// One measure, so one color. Every bar has its number beside it: the list is
// also the table of the chart. The longest bar is the largest status.
function StatusBars({ counts }) {
  const largest = Math.max(1, ...Object.values(counts));
  return (
    <section className="rounded-xl border bg-card p-5" aria-labelledby="by-status">
      <h2 id="by-status" className="mb-4 font-heading text-lg font-semibold">
        Where these orders are now
      </h2>
      <dl className="space-y-3">
        {Object.entries(STATUS_LABELS).map(([status, label]) => {
          const count = counts[status] ?? 0;
          return (
            <div
              key={status}
              className="grid grid-cols-[9.5rem_minmax(0,1fr)] items-center gap-x-4 text-sm"
            >
              <dt>{label}</dt>
              <dd className="flex items-center gap-2 border-l border-input">
                {count > 0 && (
                  <span
                    aria-hidden="true"
                    className="h-5 rounded-r bg-primary"
                    // Leaves room at the end for the number of the longest bar.
                    style={{ width: `calc((100% - 3.5rem) * ${count / largest})` }}
                  />
                )}
                <span className={cn('tabular-nums', count === 0 && 'pl-2 text-muted-foreground')}>
                  {count}
                </span>
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

const orders = (count) => `${count} ${count === 1 ? 'order' : 'orders'}`;

function Report({ report }) {
  const { revenue, refunded, paidOrders, averageOrderValue } = report;
  const { ordersByStatus, couponOrders, totalDiscount } = report;
  return (
    <div className="space-y-6">
      <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Figure label="Revenue" value={formatMoney(revenue)}>
          {paidOrders === undefined
            ? 'Orders that are delivered and paid.'
            : `From ${orders(paidOrders)} delivered and paid.`}
        </Figure>
        <Figure label="Refunded" value={formatMoney(refunded)}>
          {refunded === 0 ? 'No money was given back.' : 'Already taken off the revenue.'}
        </Figure>
        <Figure label="Average order" value={formatMoney(averageOrderValue)}>
          Of the orders in the revenue.
        </Figure>
        <Figure label="Given as discounts" value={formatMoney(totalDiscount)}>
          {couponOrders === 0
            ? 'No order used a coupon.'
            : `${orders(couponOrders)} used a coupon.`}
        </Figure>
      </dl>
      <StatusBars counts={ordersByStatus} />
    </div>
  );
}

const chip =
  'inline-flex h-9 items-center rounded-full border border-input bg-card px-3.5 text-sm font-medium hover:bg-muted aria-[current=true]:border-primary aria-[current=true]:bg-secondary aria-[current=true]:text-secondary-foreground';

export default function SalesPage() {
  const [today] = useState(() => cairoDayOf(Date.now()));
  const { filters, change } = useUrlFilters(PATH, (params) => readSalesRange(params, today));
  const { data: report, error, refetch, isPlaceholderData } = useSales(filters);
  const { from, to } = filters;
  const isEmpty = report && Object.values(report.ordersByStatus).every((count) => count === 0);
  const nameOf = (day) => formatDate(cairoDay(day).start);

  return (
    <>
      <PageHeader title="Sales">
        Orders are counted on the day they were placed. Money counts only after an order is
        delivered and its cash is confirmed, and a confirmed refund is taken off.
      </PageHeader>
      <div className="mb-6 flex flex-wrap items-end gap-x-6 gap-y-4">
        <div className="grid w-full grid-cols-2 gap-3 sm:w-auto sm:grid-cols-[10rem_10rem]">
          <DayRangeInputs id="sales" filters={filters} onChange={change} />
        </div>
        <ul aria-label="Common ranges" className="flex flex-wrap gap-2">
          {presets(today).map(({ label, ...range }) => (
            <li key={label}>
              <Link
                to={`${PATH}${toQuery(range)}`}
                preventScrollReset
                aria-current={range.from === from && range.to === to}
                className={chip}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <p role="status" className="mb-4 text-sm text-muted-foreground">
        {report && (from === to ? nameOf(from) : `${nameOf(from)} to ${nameOf(to)}`)}
      </p>

      {!report && !error && (
        <div role="status" aria-label="Loading the report" className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((key) => (
              <Skeleton key={key} className="h-28 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-64 rounded-xl" />
        </div>
      )}
      {!report && error && <ErrorState error={error} onRetry={refetch} />}
      {isEmpty && (
        <EmptyState icon={PackageIcon} title="No orders in these days">
          Choose other days to see their sales.
        </EmptyState>
      )}
      {report && !isEmpty && (
        <div aria-busy={isPlaceholderData} className={isPlaceholderData ? 'opacity-60' : undefined}>
          <Report report={report} />
        </div>
      )}
    </>
  );
}
