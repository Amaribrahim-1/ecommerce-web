import { cn } from 'cn';
import { Skeleton } from '@/components/ui/skeleton';

// The lists of the dashboard: one card, a line between rows.
export function Rows({ className, ...props }) {
  return <ul className={cn('divide-y rounded-xl border bg-card', className)} {...props} />;
}

// The buttons of one row. Text only on a phone: with icons, four of them do not
// fit on one line. A spinner stays, because it is news.
export function RowActions({ className, ...props }) {
  return (
    <div
      className={cn(
        '-ml-3 flex flex-wrap items-center gap-1 max-sm:[&_svg:not([role=status])]:hidden',
        className,
      )}
      {...props}
    />
  );
}

export function RowsSkeleton({ label, count = 5, className = 'h-20' }) {
  return (
    <div role="status" aria-label={label} className="space-y-px overflow-hidden rounded-xl border">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className={cn('rounded-none', className)} />
      ))}
    </div>
  );
}
