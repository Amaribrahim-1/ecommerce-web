import { cn } from 'cn';
import { CheckIcon, XIcon } from 'lucide-react';
import { formatDateTime } from '@/lib/format';
import { timelineOf } from './status';

const dots = {
  done: 'border-primary bg-primary text-primary-foreground',
  now: 'border-primary bg-saffron',
  next: 'border-input bg-card',
  cancelled: 'border-destructive bg-destructive text-white',
};

export function OrderTimeline({ order, texts }) {
  const steps = timelineOf(order, texts);
  return (
    <ol>
      {steps.map(({ status, state, label, at, texts }, index) => {
        // The end of the road is a finished step, not a waiting one.
        const look = state === 'now' && status === 'delivered' ? 'done' : state;
        return (
          <li
            key={status}
            aria-current={state === 'now' || state === 'cancelled' ? 'step' : undefined}
            className="relative flex gap-4 pb-6 last:pb-0"
          >
            {index < steps.length - 1 && (
              <span
                aria-hidden="true"
                className={cn(
                  'absolute top-6 bottom-0 left-3 w-0.5 -translate-x-1/2',
                  state === 'done' ? 'bg-primary' : 'bg-border',
                )}
              />
            )}
            <span
              aria-hidden="true"
              className={cn(
                'grid size-6 shrink-0 place-items-center rounded-full border-2',
                dots[look],
              )}
            >
              {look === 'done' && <CheckIcon className="size-3.5" strokeWidth={3} />}
              {look === 'cancelled' && <XIcon className="size-3.5" strokeWidth={3} />}
            </span>
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <p className={state === 'next' ? 'text-muted-foreground' : 'font-medium'}>
                {label}
                {state === 'next' && <span className="sr-only"> (not yet)</span>}
              </p>
              {at && (
                <p className="text-sm text-muted-foreground tabular-nums">{formatDateTime(at)}</p>
              )}
              {texts.map((text) => (
                <p key={text} className="mt-1 text-sm">
                  {text}
                </p>
              ))}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
