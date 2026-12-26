import { ArrowLeftIcon, CircleCheckIcon, PackageIcon } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { PageHeader } from '@/components/shared/page';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { OrderReturns } from '@/features/returns/order-returns';
import { formatDateTime, formatMoney } from '@/lib/format';
import { useOrder } from './api';
import { CancelOrderDialog } from './cancel-order-dialog';
import { AddressCard, ItemsCard, OrderCard, OrderSkeleton } from './order-cards';
import { OrderStatusBadge } from './order-status-badge';
import { OrderTimeline } from './order-timeline';
import { canCancel } from './status';

function OrderDetails({ order, isNew }) {
  const [cancelling, setCancelling] = useState(false);
  const { orderNumber, createdAt, status, total } = order;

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
          <OrderCard title="Progress">
            <OrderTimeline order={order} />
            {canCancel(order) && (
              <Button variant="destructive" className="mt-6" onClick={() => setCancelling(true)}>
                Cancel order
              </Button>
            )}
          </OrderCard>
          {status === 'delivered' && <OrderReturns order={order} />}
        </div>
        <div className="space-y-6">
          <ItemsCard order={order} />
          <AddressCard address={order.shippingAddress} />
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
      {!order && !error && <OrderSkeleton />}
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
