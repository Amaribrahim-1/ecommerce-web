import { cn } from 'cn';
import { TriangleAlertIcon } from 'lucide-react';

export function Section({ title, children }) {
  return (
    <section className="rounded-xl border bg-card p-5">
      <h2 className="mb-4 font-heading text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

// Something that stands in the way of the order, and what to do about it.
export function ProblemText({ title, children, className }) {
  return (
    <div role="alert" className={cn('flex gap-2 text-sm', className)}>
      <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
      <div className="min-w-0 space-y-2 [overflow-wrap:anywhere]">
        <p>
          <strong className="font-semibold text-destructive">{title}</strong> {children}
        </p>
      </div>
    </div>
  );
}
