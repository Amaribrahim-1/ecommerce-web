import { CloudAlertIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { errorMessage } from '@/lib/api-error';

export function PageLoader() {
  return (
    <div className="grid min-h-64 flex-1 place-items-center">
      <Spinner className="size-7 text-primary" />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-input bg-card px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-secondary text-secondary-foreground">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <h2 className="font-heading text-lg font-semibold">{title}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">{children}</p>
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  // A refused filter has no form field to stand under, so its reason is shown here:
  // "The range can be at most 366 days", not "Invalid request data.".
  const reason = error?.status === 400 ? error.details?.[0]?.message : undefined;
  return (
    <div role="alert" className="flex flex-1 flex-col items-center gap-3 px-6 py-12 text-center">
      <CloudAlertIcon className="size-8 text-destructive" aria-hidden="true" />
      <h2 className="font-heading text-lg font-semibold">This did not load</h2>
      <p className="max-w-sm text-sm text-muted-foreground">{reason ?? errorMessage(error)}</p>
      <Button variant="outline" onClick={() => onRetry()}>
        Try again
      </Button>
    </div>
  );
}
