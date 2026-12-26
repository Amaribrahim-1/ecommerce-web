import { ArrowLeftIcon, MailIcon, PackageIcon, PhoneIcon } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { PageHeader } from '@/components/shared/page';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { AddressCard, ItemsCard, OrderCard, OrderSkeleton } from '@/features/orders/order-cards';
import { OrderStatusBadge } from '@/features/orders/order-status-badge';
import { OrderTimeline } from '@/features/orders/order-timeline';
import { STAFF_TEXTS } from '@/features/orders/status';
import { formatDateTime } from '@/lib/format';
import { useStaffOrder } from './api';
import { OrderActions } from './order-actions';

const contact =
  'inline-flex min-h-6 items-center gap-1.5 text-primary underline-offset-4 hover:underline';

function CustomerCard({ customer: { name, phone, email } }) {
  return (
    <OrderCard title="Customer">
      <div className="space-y-1 text-sm [overflow-wrap:anywhere]">
        <p className="font-medium">{name}</p>
        {phone && (
          <p>
            <a href={`tel:${phone}`} className={contact}>
              <PhoneIcon className="size-3.5 shrink-0" aria-hidden="true" /> {phone}
            </a>
          </p>
        )}
        {email && (
          <p>
            <a href={`mailto:${email}`} className={contact}>
              <MailIcon className="size-3.5 shrink-0" aria-hidden="true" /> {email}
            </a>
          </p>
        )}
      </div>
    </OrderCard>
  );
}

function OrderDetails({ order }) {
  const { orderNumber, createdAt, status, customer, shippingAddress } = order;
  return (
    <>
      <PageHeader
        title={`Order ${orderNumber}`}
        action={<OrderStatusBadge status={status} className="h-7 px-3 text-sm" />}
      >
        {`Placed on ${formatDateTime(createdAt)}.`}
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <OrderCard title="Progress">
            <OrderTimeline order={order} texts={STAFF_TEXTS} />
            <OrderActions order={order} />
          </OrderCard>
          {customer && <CustomerCard customer={customer} />}
          <AddressCard address={shippingAddress} />
        </div>
        <ItemsCard order={order} showSku />
      </div>
    </>
  );
}

export default function StaffOrderPage() {
  const { id } = useParams();
  const { data: order, error, refetch } = useStaffOrder(id);
  // 400: the id in the address is not an id at all.
  const isMissing = error?.status === 404 || error?.status === 400;

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-3">
        <Link to="/dashboard/orders">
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
                <Link to="/dashboard/orders">See the orders</Link>
              </Button>
            }
          >
            The link may be wrong. You can also search for the order by its number.
          </EmptyState>
        </>
      )}
      {!order && error && !isMissing && <ErrorState error={error} onRetry={refetch} />}
      {order && !isMissing && <OrderDetails key={id} order={order} />}
    </>
  );
}
