import { ArrowLeftIcon, CircleCheckIcon, PackageIcon } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { PageHeader } from '@/components/shared/page';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { AddressText } from '@/features/account/address-text';
import { formatDateTime, formatMoney } from '@/lib/format';
import { DemoOrderSteps } from '@/mocks/demo-ui';
import { useOrder } from './api';
import { CancelOrderDialog } from './cancel-order-dialog';
import { OrderLines, OrderTotals } from './order-lines';
import { OrderStatusBadge } from './order-status-badge';
import { OrderTimeline } from './order-timeline';
import { canCancel, paymentText } from './status';

function Card({ title, children }) {
  return (
    <section className="rounded-xl border bg-card p-5">
      <h2 className="mb-4 font-heading text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function OrderDetails({ order, isNew }) {
  const [cancelling, setCancelling] = useState(false);
  const { orderNumber, createdAt, status, items, shippingAddress, total } = order;

  return (
    <>
      <PageHeader
        title={`Order ${orderNumber}`}
        action={<OrderStatusBadge status={status} className="h-7 px-3 text-sm" />}
      >
        {`Placed on ${formatDateTime(createdAt)}.`}
      </PageHeader>

      {isNew && status === 'pending' && (
        <div
          role="status"
          className="mb-6 flex gap-3 rounded-xl bg-secondary p-5 text-secondary-foreground"
        >
          <CircleCheckIcon className="mt-0.5 size-6 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-heading text-lg font-semibold">Thank you, we have your order</p>
            <p className="text-sm">
              {`You pay ${formatMoney(total)} in cash when it arrives. Follow it on this page.`}
            </p>
          </div>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Card title="Progress">
            <OrderTimeline order={order} />
            {canCancel(order) && (
              <Button variant="destructive" className="mt-6" onClick={() => setCancelling(true)}>
                Cancel order
              </Button>
            )}
          </Card>
          {import.meta.env.DEV && <DemoOrderSteps order={order} />}
        </div>
        <div className="space-y-6">
          <Card title="Items">
            <div className="-mt-3 mb-3 border-b">
              <OrderLines items={items} />
            </div>
            <OrderTotals {...order} />
            <p className="mt-4 rounded-lg bg-muted p-3 text-sm">{paymentText(order)}</p>
          </Card>
          <Card title="Delivery address">
            <address className="space-y-0.5 text-sm [overflow-wrap:anywhere] not-italic">
              <AddressText address={shippingAddress} />
            </address>
          </Card>
        </div>
      </div>

      {cancelling && <CancelOrderDialog order={order} onClose={() => setCancelling(false)} />}
    </>
  );
}

export default function OrderPage() {
  const { id } = useParams();
  const { state } = useLocation();
  const { data: order, error, refetch } = useOrder(id);
  // 400: the id in the address is not an id at all.
  const isMissing = error?.status === 404 || error?.status === 400;

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-3">
        <Link to="/account/orders">
          <ArrowLeftIcon /> All orders
        </Link>
      </Button>
      {!order && !error && (
        <div role="status" aria-label="Loading order" className="space-y-6">
          <Skeleton className="h-16 max-w-md rounded-xl" />
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-80 rounded-xl" />
            <Skeleton className="h-80 rounded-xl" />
          </div>
        </div>
      )}
      {isMissing && (
        <>
          <title>Order not found | Dukkan</title>
          <EmptyState
            icon={PackageIcon}
            title="We could not find this order"
            action={
              <Button asChild>
                <Link to="/account/orders">See your orders</Link>
              </Button>
            }
          >
            The link may be wrong, or the order belongs to another account.
          </EmptyState>
        </>
      )}
      {!order && error && !isMissing && <ErrorState error={error} onRetry={refetch} />}
      {order && !isMissing && <OrderDetails key={id} order={order} isNew={state?.isNew === true} />}
    </>
  );
}
