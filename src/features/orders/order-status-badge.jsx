import { cn } from 'cn';
import { Badge } from '@/components/ui/badge';
import { statusLabel } from './status';

// Saffron: waiting for the store. Tinted: on its way. Filled: arrived.
const looks = {
  pending: { className: 'bg-saffron text-foreground' },
  delivered: { variant: 'default' },
  cancelled: { variant: 'outline' },
};

export function OrderStatusBadge({ status, className }) {
  const { variant = 'secondary', className: look } = looks[status] ?? {};
  return (
    <Badge variant={variant} className={cn('h-6', look, className)}>
      {statusLabel(status)}
    </Badge>
  );
}
