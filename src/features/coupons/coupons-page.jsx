import {
  HistoryIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  TicketPercentIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { ConfirmDialog, FormDialog } from '@/components/shared/dialogs';
import { PageHeader } from '@/components/shared/page';
import { PagedList } from '@/components/shared/paged-list';
import { RowActions } from '@/components/shared/rows';
import { EmptyState } from '@/components/shared/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { formatMoney } from '@/lib/format';
import { readOption, readPage } from '@/lib/url-params';
import { useUrlFilters } from '@/lib/use-url-filters';
import { useCoupons, useSaveCoupon } from './api';
import { couponDates, couponState, couponUses, couponWorth, STATE_LABELS } from './coupon';
import { CouponForm } from './coupon-form';

const FILTERS = { active: 'Working now', expired: 'Expired' };
const readFilters = (params) => ({
  status: readOption(params, 'status', Object.keys(FILTERS)),
  page: readPage(params),
});

const looks = { active: 'secondary', 'used-up': 'destructive' };

function CouponRow({ coupon, now, onAction }) {
  const { _id, code, minSubtotal, isActive } = coupon;
  const state = couponState(coupon, now);
  const action = (type, label, Icon) => (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => onAction(type, coupon)}
      aria-label={`${label} ${code}`}
    >
      <Icon /> {label}
    </Button>
  );

  return (
    <li className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
        <h2 className="flex flex-wrap items-center gap-2 font-medium [overflow-wrap:anywhere]">
          {code}
          <Badge variant={looks[state] ?? 'outline'} className="h-6">
            {STATE_LABELS[state]}
          </Badge>
        </h2>
        <p className="font-medium tabular-nums">{couponWorth(coupon)}</p>
      </div>
      <p className="mt-1 text-sm text-muted-foreground tabular-nums">
        {couponDates(coupon)}
        {minSubtotal > 0 && `, for items worth ${formatMoney(minSubtotal)} or more`}
      </p>
      <p className="text-sm text-muted-foreground tabular-nums">{couponUses(coupon)}</p>
      <RowActions className="mt-3">
        {action('edit', 'Edit', PencilIcon)}
        {state !== 'expired' &&
          (isActive ? action('stop', 'Stop', PauseIcon) : action('start', 'Start', PlayIcon))}
        <Button asChild variant="ghost" size="sm">
          <Link
            to={`/dashboard/audit-log?entityType=Coupon&entityId=${_id}`}
            aria-label={`History of ${code}`}
          >
            <HistoryIcon /> History
          </Link>
        </Button>
      </RowActions>
    </li>
  );
}

function SwitchDialog({ coupon, isStarting, onClose }) {
  const saveCoupon = useSaveCoupon();
  const { _id, code } = coupon;
  return (
    <ConfirmDialog
      title={isStarting ? `Start ${code} again?` : `Stop ${code}?`}
      confirmLabel={isStarting ? 'Start coupon' : 'Stop coupon'}
      onConfirm={async () => {
        await saveCoupon.mutateAsync({ id: _id, body: { isActive: isStarting } });
        toast.success(isStarting ? `${code} can be used again` : `${code} is stopped`);
      }}
      onClose={onClose}
    >
      <p>
        {isStarting
          ? 'Customers can use it again, on the days it has.'
          : 'Customers cannot use it until you start it again. Orders that already used it keep their discount.'}
      </p>
    </ConfirmDialog>
  );
}

export default function CouponsPage() {
  const { filters, change, linkTo } = useUrlFilters('/dashboard/coupons', readFilters);
  const query = useCoupons(filters);
  const { data, dataUpdatedAt } = query;
  // null, or { type: 'add' | 'edit' | 'stop' | 'start', coupon }
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  const addButton = (
    <Button onClick={() => setDialog({ type: 'add' })}>
      <PlusIcon /> Add coupon
    </Button>
  );

  return (
    <>
      <PageHeader title="Coupons" action={addButton}>
        Codes that customers type at checkout. The discount is on the items, never on delivery.
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <NativeSelect
          aria-label="Status"
          className="w-full sm:w-48"
          value={filters.status}
          onChange={(event) => change({ status: event.target.value })}
        >
          <NativeSelectOption value="">All coupons</NativeSelectOption>
          {Object.entries(FILTERS).map(([value, label]) => (
            <NativeSelectOption key={value} value={value}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <p role="status" className="text-sm text-muted-foreground">
          {data && `${data.total} ${data.total === 1 ? 'coupon' : 'coupons'}`}
        </p>
      </div>

      <PagedList
        query={query}
        items={data?.coupons}
        page={filters.page}
        linkTo={linkTo}
        icon={TicketPercentIcon}
        loadingLabel="Loading coupons"
        skeletonClassName="h-36"
        renderItem={(coupon) => (
          <CouponRow
            key={coupon._id}
            coupon={coupon}
            now={dataUpdatedAt}
            onAction={(type, target) => setDialog({ type, coupon: target })}
          />
        )}
        empty={
          filters.status ? (
            <EmptyState
              icon={TicketPercentIcon}
              title={filters.status === 'active' ? 'No coupon works now' : 'No coupon has expired'}
              action={
                <Button asChild variant="outline">
                  <Link to="/dashboard/coupons">Show all coupons</Link>
                </Button>
              }
            >
              Stopped coupons, and those that have not started, are only in the full list.
            </EmptyState>
          ) : (
            <EmptyState icon={TicketPercentIcon} title="No coupons yet" action={addButton}>
              Add a code, how much it takes off, and the days it works.
            </EmptyState>
          )
        }
      />

      {(dialog?.type === 'add' || dialog?.type === 'edit') && (
        <FormDialog
          title={dialog.coupon ? `Edit ${dialog.coupon.code}` : 'Add a coupon'}
          description={
            dialog.coupon
              ? 'The code and the kind of discount never change.'
              : 'It works from its first day, without another step.'
          }
          onClose={close}
        >
          <CouponForm
            coupon={dialog.coupon}
            onCancel={close}
            onSaved={(code) => {
              close();
              toast.success(dialog.coupon ? `${code} is saved` : `${code} was added`);
            }}
          />
        </FormDialog>
      )}
      {(dialog?.type === 'stop' || dialog?.type === 'start') && (
        <SwitchDialog coupon={dialog.coupon} isStarting={dialog.type === 'start'} onClose={close} />
      )}
    </>
  );
}
