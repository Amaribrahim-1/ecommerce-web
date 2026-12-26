import { Skeleton } from '@/components/ui/skeleton';
import { AddressText } from '@/features/account/address-text';
import { OrderLines, OrderTotals } from './order-lines';
import { paymentText } from './status';

// The parts of an order's page that the customer and the staff both have.
export function OrderCard({ title, children }) {
  return (
    <section className="rounded-xl border bg-card p-5">
      <h2 className="mb-4 font-heading text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

// `showSku`: the staff find an item in the warehouse by it.
export function ItemsCard({ order, showSku }) {
  return (
    <OrderCard title="Items">
      <div className="-mt-3 mb-3 border-b">
        <OrderLines items={order.items} showSku={showSku} />
      </div>
      <OrderTotals {...order} />
      <p className="mt-4 rounded-lg bg-muted p-3 text-sm">{paymentText(order)}</p>
    </OrderCard>
  );
}

export function AddressCard({ address }) {
  return (
    <OrderCard title="Delivery address">
      <address className="space-y-0.5 text-sm [overflow-wrap:anywhere] not-italic">
        <AddressText address={address} />
      </address>
    </OrderCard>
  );
}

export function OrderSkeleton() {
  return (
    <div role="status" aria-label="Loading order" className="space-y-6">
      <Skeleton className="h-16 max-w-md rounded-xl" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  );
}
