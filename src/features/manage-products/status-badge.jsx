import { cn } from 'cn';
import { Badge } from '@/components/ui/badge';

// Filled: customers can buy it. Tinted: they see it but cannot. Outline: they
// do not see it at all.
export function StatusBadge({ status, className }) {
  let variant = 'outline';
  if (status.isBuyable) variant = 'secondary';
  else if (status.isListed) variant = 'destructive';
  return (
    <Badge variant={variant} className={cn('h-6', className)}>
      {status.label}
    </Badge>
  );
}
