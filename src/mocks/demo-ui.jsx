import { FlaskConicalIcon } from 'lucide-react';
import { useLocation } from 'react-router';
import { DEMO_PASSWORD, hasDemo, isDemo } from './demo-mode';

// Development only: every use is behind import.meta.env.DEV, so none of this
// is in a production build.
const accounts = [
  ['Customer', 'customer@demo.test'],
  ['Admin', 'admin@demo.test'],
  ['Catalog manager', 'catalog@demo.test'],
  ['Order operator', 'orders@demo.test'],
];

// With the real API, only these pages show anything made up.
const PAGES = {
  placeOrder: /^\/checkout/,
  orders: /^\/account\/orders(\/|$)/,
  manageOrders: /^\/dashboard\/orders(\/|$)/,
  returns: /^\/(account\/orders\/|dashboard\/returns)/,
  sales: /^\/dashboard\/sales/,
  lowStock: /^\/dashboard\/low-stock/,
};

const PART_TEXT = 'Demo page: the API does not have this part yet.';

export function DemoBanner() {
  const { pathname } = useLocation();
  const isPartDemo = Object.keys(PAGES).some((part) => hasDemo(part) && PAGES[part].test(pathname));
  if (!isDemo() && !isPartDemo) return null;
  return (
    <aside
      aria-label="Demo"
      className="flex items-center justify-center gap-2 bg-saffron px-4 py-1.5 text-center text-sm font-medium text-foreground"
    >
      <FlaskConicalIcon className="size-4 shrink-0" aria-hidden="true" />
      {isDemo()
        ? 'Demo data: the API is not running. Start it, then reload.'
        : `${PART_TEXT} ${hasDemo('placeOrder') ? 'Orders and returns are saved in this browser only.' : 'New orders are saved in the API, but what happens to them next stays in this browser.'}`}
    </aside>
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
