import {
  HistoryIcon,
  MapPinOffIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  Trash2Icon,
  TruckIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { ConfirmDialog, FormDialog } from '@/components/shared/dialogs';
import { PageHeader } from '@/components/shared/page';
import { RowActions, Rows, RowsSkeleton } from '@/components/shared/rows';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/api-error';
import { formatMoney } from '@/lib/format';
import { useDeleteZone, useSaveZone, useZones } from './api';
import { governorateNames, takenGovernorate, uncovered } from './coverage';
import { ZoneForm } from './zone-form';

function ZoneRow({ zone, onAction }) {
  const { _id, name, fee, governorates, isActive } = zone;
  const action = (type, label, Icon) => (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => onAction(type, zone)}
      aria-label={`${label} ${name}`}
    >
      <Icon /> {label}
    </Button>
  );

  return (
    <li className="p-5">
      <div className="flex items-start justify-between gap-4">
        <h2 className="flex min-w-0 flex-wrap items-center gap-2 font-medium [overflow-wrap:anywhere]">
          {name}
          {!isActive && <Badge variant="outline">Stopped</Badge>}
        </h2>
        <p className="shrink-0 font-medium tabular-nums">{fee === 0 ? 'Free' : formatMoney(fee)}</p>
      </div>
      <p className="mt-1 max-w-prose text-sm text-muted-foreground">
        {governorateNames(governorates).join(', ')}
      </p>
      <RowActions className="mt-3">
        {action('edit', 'Edit', PencilIcon)}
        {isActive ? action('stop', 'Stop', PauseIcon) : action('start', 'Start', PlayIcon)}
        {action('delete', 'Delete', Trash2Icon)}
        <Button asChild variant="ghost" size="sm">
          <Link
            to={`/dashboard/audit-log?entityType=ShippingZone&entityId=${_id}`}
            aria-label={`History of ${name}`}
          >
            <HistoryIcon /> History
          </Link>
        </Button>
      </RowActions>
    </li>
  );
}

function Uncovered({ zones }) {
  const names = governorateNames(uncovered(zones));
  if (names.length === 0) {
    return <p className="mb-6 text-sm text-muted-foreground">You deliver to every governorate.</p>;
  }
  return (
    <section
      aria-labelledby="uncovered-title"
      className="mb-6 flex gap-3 rounded-xl border border-dashed border-input p-5"
    >
      <MapPinOffIcon className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
      <div>
        <h2 id="uncovered-title" className="font-medium">
          {`You do not deliver to ${names.length} ${names.length === 1 ? 'governorate' : 'governorates'}`}
        </h2>
        <p className="text-sm text-muted-foreground">{names.join(', ')}</p>
      </div>
    </section>
  );
}

function ZoneConfirm({ type, zone, onClose }) {
  const saveZone = useSaveZone();
  const deleteZone = useDeleteZone();
  const { _id, name, governorates } = zone;
  const places = governorateNames(governorates).join(', ');
  const setActive = async (isActive) => {
    await saveZone.mutateAsync({ id: _id, values: { isActive } });
    toast.success(isActive ? `${name} is delivering again` : `Delivery to ${name} is stopped`);
  };

  if (type === 'delete') {
    return (
      <ConfirmDialog
        title={`Delete "${name}"?`}
        confirmLabel="Delete zone"
        destructive
        onConfirm={async () => {
          await deleteZone.mutateAsync(_id);
          toast.success(`${name} was deleted`);
        }}
        onClose={onClose}
      >
        <p>
          {zone.isActive
            ? `Customers in ${places} will not be able to order. To stop for a while only, use Stop.`
            : 'It is already stopped, so customers will not notice.'}
        </p>
      </ConfirmDialog>
    );
  }

  const isStarting = type === 'start';
  return (
    <ConfirmDialog
      title={isStarting ? `Start "${name}" again?` : `Stop delivery to "${name}"?`}
      confirmLabel={isStarting ? 'Start delivery' : 'Stop delivery'}
      onConfirm={() => setActive(isStarting)}
      onClose={onClose}
      describeError={(error) => {
        const taken = takenGovernorate(error.message);
        return taken
          ? `${taken} is in another active zone now. Edit one of the two zones and take it out, then start this one.`
          : errorMessage(error);
      }}
    >
      <p>
        {isStarting
          ? `Customers in ${places} can order again, for ${zone.fee === 0 ? 'free delivery' : formatMoney(zone.fee)}.`
          : `Customers in ${places} will not be able to order until you start it again.`}
      </p>
    </ConfirmDialog>
  );
}

export default function ZonesPage() {
  const { data: zones, error, refetch } = useZones();
  // null, or { type: 'add' | 'edit' | 'stop' | 'start' | 'delete', zone }
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  const addButton = (
    <Button onClick={() => setDialog({ type: 'add' })}>
      <PlusIcon /> Add zone
    </Button>
  );

  return (
    <>
      <PageHeader title="Shipping zones" action={zones?.length > 0 && addButton}>
        A zone is a group of governorates with one delivery fee. Orders that are already placed keep
        their fee.
      </PageHeader>

      {!zones && !error && <RowsSkeleton label="Loading zones" count={4} className="h-28" />}
      {!zones && error && <ErrorState error={error} onRetry={refetch} />}
      {zones?.length === 0 && (
        <EmptyState icon={TruckIcon} title="You do not deliver anywhere yet" action={addButton}>
          Add a zone with its governorates and fee. Customers outside every zone cannot order.
        </EmptyState>
      )}
      {zones?.length > 0 && (
        <>
          <Uncovered zones={zones} />
          <Rows>
            {zones.map((zone) => (
              <ZoneRow
                key={zone._id}
                zone={zone}
                onAction={(type, target) => setDialog({ type, zone: target })}
              />
            ))}
          </Rows>
        </>
      )}

      {(dialog?.type === 'add' || dialog?.type === 'edit') && (
        <FormDialog
          title={dialog.zone ? 'Edit zone' : 'Add a zone'}
          description={
            !dialog.zone
              ? 'Every order to these governorates pays the same fee.'
              : dialog.zone.isActive
                ? 'Customers pay the new fee from their next order.'
                : 'Delivery to this zone is stopped. Saving does not start it.'
          }
          onClose={close}
        >
          <ZoneForm
            zone={dialog.zone}
            zones={zones}
            onCancel={close}
            onSaved={(name) => {
              close();
              toast.success(dialog.zone ? `${name} is saved` : `${name} was added`);
            }}
          />
        </FormDialog>
      )}
      {['stop', 'start', 'delete'].includes(dialog?.type) && (
        <ZoneConfirm type={dialog.type} zone={dialog.zone} onClose={close} />
      )}
    </>
  );
}
