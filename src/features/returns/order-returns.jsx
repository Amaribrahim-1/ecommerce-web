import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { OrderCard } from '@/features/orders/order-cards';
import { errorMessage } from '@/lib/api-error';
import { formatDate } from '@/lib/format';
import { useOrderReturns } from './api';
import { ReturnStatusBadge } from './return-badges';
import { ReturnDialog } from './return-dialog';
import { ReturnItems } from './return-items';
import { isOpen, returnText } from './status';

function Request({ request }) {
  return (
    <li className="space-y-1 py-4 first:pt-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {`Asked on ${formatDate(request.createdAt)}`}
        </p>
        <ReturnStatusBadge status={request.status} />
      </div>
      <ReturnItems items={request.items} />
      <p className="text-sm">{returnText(request)}</p>
    </li>
  );
}

// On the customer's page of a delivered order.
export function OrderReturns({ order }) {
  const { data: requests, error, refetch } = useOrderReturns(order._id);
  const [asking, setAsking] = useState(false);

  return (
    <OrderCard title="Returns">
      {!requests && !error && (
        <div role="status" aria-label="Loading returns">
          <Skeleton className="h-16 rounded-lg" />
        </div>
      )}
      {!requests && error && (
        <div role="alert" className="space-y-3 text-sm">
          <p>{errorMessage(error)}</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      )}
      {requests?.length > 0 && (
        <ul className="divide-y">
          {requests.map((request) => (
            <Request key={request._id} request={request} />
          ))}
        </ul>
      )}
      {requests && !requests.some(isOpen) && (
        <>
          {requests.length === 0 && (
            <p className="mb-4 text-sm text-muted-foreground">
              Something wrong with an item? Tell us, and we will arrange to take it back.
            </p>
          )}
          <Button variant="outline" onClick={() => setAsking(true)}>
            Return items
          </Button>
        </>
      )}
      {asking && <ReturnDialog order={order} onClose={() => setAsking(false)} />}
    </OrderCard>
  );
}
