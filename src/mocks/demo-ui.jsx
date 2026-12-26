import { useMutation } from '@tanstack/react-query';
import { FlaskConicalIcon } from 'lucide-react';
import { useLocation } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useRefreshOrders } from '@/features/orders/api';
import { api } from '@/lib/api-client';
import { errorMessage } from '@/lib/api-error';
import { DEMO_PASSWORD, hasDemoOrders, isDemo } from './demo-mode';

// Development only: every use is behind import.meta.env.DEV, so none of this
// is in a production build.
const accounts = [
  ['Customer', 'customer@demo.test'],
  ['Admin', 'admin@demo.test'],
  ['Catalog manager', 'catalog@demo.test'],
  ['Order operator', 'orders@demo.test'],
];

export function DemoBanner() {
  const { pathname } = useLocation();
  // With the real API, only the pages about orders show anything made up.
  const isAboutOrders = /^\/(checkout|account\/orders)(\/|$)/.test(pathname);
  if (!isDemo() && !(hasDemoOrders() && isAboutOrders)) return null;
  return (
    <p className="flex items-center justify-center gap-2 bg-saffron px-4 py-1.5 text-center text-sm font-medium text-foreground">
      <FlaskConicalIcon className="size-4 shrink-0" aria-hidden="true" />
      {isDemo()
        ? 'Demo data: the API is not running. Start it, then reload.'
        : 'Demo orders: the API has no orders yet, so they are saved in this browser only.'}
    </p>
  );
}

export function DemoAccounts() {
  if (!isDemo()) return null;
  return (
    <section className="mt-8 rounded-lg border border-dashed border-input p-4 text-sm">
      <h2 className="font-semibold">Demo accounts</h2>
      <p className="text-muted-foreground">
        Password for all: <code className="text-foreground">{DEMO_PASSWORD}</code>
      </p>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {accounts.map(([role, email]) => (
          <div key={email} className="contents">
            <dt className="text-muted-foreground">{role}</dt>
            <dd>{email}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function DemoResetLink() {
  if (!isDemo()) return null;
  return (
    <p className="mt-6 rounded-lg border border-dashed border-input p-4 text-sm">
      The demo sends no email. If the account exists, its link is in the browser console.
    </p>
  );
}

// One code for each answer, from seedCoupons in order-data.js.
export function DemoCoupons() {
  if (!isDemo()) return null;
  return (
    <p className="mt-4 rounded-lg border border-dashed border-input p-3 text-sm text-muted-foreground">
      Demo codes that work: SAVE10, WELCOME50. Refused: BIG200, SUMMER, SOON, FIRST100, STOPPED.
    </p>
  );
}

// Stands in for the staff until their order screens exist (F5).
export function DemoOrderSteps({ order }) {
  const refresh = useRefreshOrders();
  const nextStep = useMutation({
    mutationFn: () => api.post(`/demo/orders/${order._id}/next-step`),
    onSettled: () => refresh(),
    onError: (error) => toast.error(errorMessage(error)),
  });
  if (!hasDemoOrders() || ['delivered', 'cancelled'].includes(order.status)) return null;
  return (
    <section className="rounded-lg border border-dashed border-input p-4 text-sm">
      <h2 className="font-semibold">Demo: play the store</h2>
      <p className="text-muted-foreground">
        Staff have no order screens yet. This moves the order one step on.
      </p>
      <Button
        variant="outline"
        size="sm"
        className="mt-3"
        onClick={() => nextStep.mutate()}
        disabled={nextStep.isPending}
      >
        Next step
      </Button>
    </section>
  );
}
