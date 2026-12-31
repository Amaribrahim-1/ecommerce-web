import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { OrderCard } from '@/features/orders/order-cards';
import { errorMessage } from '@/lib/api-error';
import { formatDate, formatDateTime } from '@/lib/format';
import { useOrderReturns } from './api';
import { ReturnStatusBadge } from './return-badges';
import { ReturnDialog } from './return-dialog';
import { ReturnItems } from './return-items';
import { returnableItems } from './return-form';
import { isOpen, refundAmountText, returnText } from './status';

// No date: the order was not delivered through the dashboard, so the API decides.
const isTooLate = (until) => Boolean(until) && Date.now() > Date.parse(until);

function Request({ request }) {
  const refund = refundAmountText(request);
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
      {refund && <p className="text-sm font-medium tabular-nums">{refund}</p>}
      {request.rejectionReason && (
        <p className="text-sm [overflow-wrap:anywhere]">{`Reason: ${request.rejectionReason}`}</p>
      )}
    </li>
  );
}

// Under the requests: how to ask for one more, or why that is not possible. While
// one is waiting, its own text says what happens next.
function NextReturn({ order, requests, onAsk }) {
  if (requests.some(isOpen)) return null;
  const { returnableUntil } = order;
  const left = returnableItems(order.items, requests);
  const note = 'text-sm text-muted-foreground';
  if (left.length === 0) return <p className={`mt-4 ${note}`}>Nothing is left to return.</p>;
  if (isTooLate(returnableUntil)) {
    const ended = `The time to return items of this order ended on ${formatDate(returnableUntil)}.`;
    return <p className={requests.length > 0 ? `mt-4 ${note}` : note}>{ended}</p>;
  }
  return (
    <div className={requests.length > 0 ? 'mt-4 space-y-3' : 'space-y-3'}>
      {requests.length === 0 && (
        <p className={note}>Something wrong with an item? Tell us, and we will take it back.</p>
      )}
      {returnableUntil && (
        <p className={note}>{`You can ask until ${formatDateTime(returnableUntil)}.`}</p>
      )}
      <Button variant="outline" onClick={() => onAsk(left)}>
        Return items
      </Button>
    </div>
  );
}

// On the customer's page of a delivered order.
export function OrderReturns({ order }) {
  const { data: requests, error, refetch } = useOrderReturns(order._id);
  // The lines that the dialog offers, fixed while it is open. null: it is closed.
  const [asking, setAsking] = useState(null);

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
      {requests && <NextReturn order={order} requests={requests} onAsk={setAsking} />}
      {asking && (
        <ReturnDialog orderId={order._id} items={asking} onClose={() => setAsking(null)} />
      )}
    </OrderCard>
  );
}
