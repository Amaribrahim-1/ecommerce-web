import { cn } from 'cn';
import { Badge } from '@/components/ui/badge';
import { refundLabel, returnStatusLabel } from './status';

// The same colors as an order: saffron waits for someone, filled is finished.
const looks = {
  requested: { className: 'bg-saffron text-foreground' },
  received: { variant: 'default' },
  rejected: { variant: 'outline' },
};

export function ReturnStatusBadge({ status, className }) {
  const { variant = 'secondary', className: look } = looks[status] ?? {};
  return (
    <Badge variant={variant} className={cn('h-6', look, className)}>
      {returnStatusLabel(status)}
    </Badge>
  );
}

export function RefundBadge({ status }) {
  if (status === 'not_required') return null;
  return (
    <Badge variant={status === 'pending' ? 'destructive' : 'secondary'} className="h-6">
      {refundLabel(status)}
    </Badge>
  );
}
