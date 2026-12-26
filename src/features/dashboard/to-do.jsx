import { cn } from 'cn';
import { Link } from 'react-router';
import { Skeleton } from '@/components/ui/skeleton';
import { useStaffOrders } from '@/features/manage-orders/api';
import { useStaffReturns } from '@/features/manage-returns/api';
import { useLowStock } from '@/features/reports/api';
import { DEFAULT_THRESHOLD } from '@/features/reports/thresholds';
import { ACCESS } from '@/lib/roles';

// Each number is the `total` of the list that its link opens, so the two always
// agree.
function Task({ to, label, query: { data, isError } }) {
  const total = data?.total;
  return (
    <li
      className={cn(
        'relative rounded-xl border bg-card p-5 hover:bg-muted has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50',
        total > 0 && 'border-saffron',
      )}
    >
      <Link to={to} className="flex flex-col-reverse outline-none after:absolute after:inset-0">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className="text-3xl font-semibold">
          {total}
          {total === undefined &&
            (isError ? (
              <span className="text-base font-normal">Not available</span>
            ) : (
              <Skeleton className="h-9 w-10" />
            ))}
        </span>
      </Link>
    </li>
  );
}

const ordersIn = (view) => ({ view, search: '', from: '', to: '', page: 1 });

function OrderTasks() {
  const pending = useStaffOrders(ordersIn('pending'));
  const unpaid = useStaffOrders(ordersIn('unpaid'));
  const returns = useStaffReturns({ status: 'requested', page: 1 });
  return (
    <>
      <Task to="/dashboard/orders?view=pending" label="Orders to confirm" query={pending} />
      <Task to="/dashboard/orders?view=unpaid" label="Cash to confirm" query={unpaid} />
      <Task to="/dashboard/returns?status=requested" label="Returns to answer" query={returns} />
    </>
  );
}

function StockTask() {
  const lowStock = useLowStock({ threshold: DEFAULT_THRESHOLD, page: 1 });
  return <Task to="/dashboard/low-stock" label="Variants running out" query={lowStock} />;
}

export function ToDo({ role }) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 font-heading text-lg font-semibold">Waiting for you</h2>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {ACCESS.orders.includes(role) && <OrderTasks />}
        {ACCESS.catalog.includes(role) && <StockTask />}
      </ul>
    </section>
  );
}
