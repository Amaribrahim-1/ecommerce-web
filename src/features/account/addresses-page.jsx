import { MapPinIcon, PencilIcon, PhoneIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page';
import { EmptyState, ErrorState } from '@/components/shared/states';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { useAuth } from '@/features/auth/api';
import { errorMessage } from '@/lib/api-error';
import { GOVERNORATES } from '@/lib/governorates';
import { AddressForm } from './address-form';
import { useAddresses, useDeleteAddress, useSetDefaultAddress } from './api';
import { MAX_ADDRESSES } from './schemas';

function AddressCard({ address, onEdit, onDelete }) {
  const setDefault = useSetDefaultAddress();
  const makeDefault = () =>
    setDefault.mutate(address._id, {
      onSuccess: () => toast.success(`${address.label} is now your default address`),
      onError: (error) => toast.error(errorMessage(error)),
    });

  return (
    <li className="flex flex-col gap-3 rounded-xl border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-heading text-lg font-semibold [overflow-wrap:anywhere] break-words">
          {address.label}
        </h2>
        {address.isDefault && <Badge className="bg-saffron text-foreground">Default</Badge>}
      </div>
      <address className="flex-1 space-y-0.5 text-sm [overflow-wrap:anywhere] not-italic">
        <p className="font-medium">{address.recipientName}</p>
        <p>
          {address.building} {address.street}
          {address.apartment && `, ${address.apartment}`}
        </p>
        <p>
          {address.city}, {GOVERNORATES[address.governorate] ?? address.governorate}
        </p>
        <p className="flex items-center gap-1.5 pt-1 text-muted-foreground">
          <PhoneIcon className="size-3.5" aria-hidden="true" />
          {address.phone}
        </p>
        {address.notes && <p className="pt-1 text-muted-foreground">{address.notes}</p>}
      </address>
      <div className="-mb-1 -ml-3 flex flex-wrap items-center gap-1">
        <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`Edit ${address.label}`}>
          <PencilIcon /> Edit
        </Button>
        <Button variant="ghost" size="sm" onClick={onDelete} aria-label={`Delete ${address.label}`}>
          <Trash2Icon /> Delete
        </Button>
        {!address.isDefault && (
          <Button
            variant="ghost"
            size="sm"
            onClick={makeDefault}
            disabled={setDefault.isPending}
            aria-label={`Make ${address.label} the default`}
          >
            {setDefault.isPending ? <Spinner /> : <MapPinIcon />} Make default
          </Button>
        )}
      </div>
    </li>
  );
}

function DeleteDialog({ address, onClose }) {
  const deleteAddress = useDeleteAddress();
  const onConfirm = () =>
    deleteAddress.mutate(address._id, {
      onSuccess: () => toast.success(`${address.label} was deleted`),
      onError: (error) => toast.error(errorMessage(error)),
      onSettled: onClose,
    });

  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{`Delete "${address.label}"?`}</AlertDialogTitle>
          <AlertDialogDescription>
            {address.isDefault
              ? 'This is your default address. If you have others, the oldest one becomes the default.'
              : 'You can add it again later.'}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <Button variant="destructive" onClick={onConfirm} disabled={deleteAddress.isPending}>
            {deleteAddress.isPending && <Spinner />} Delete address
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default function AddressesPage() {
  const { user } = useAuth();
  const { data: addresses, error, refetch } = useAddresses();
  // null, { type: 'add' }, or { type: 'edit' | 'delete', address }
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);

  const isFull = addresses?.length >= MAX_ADDRESSES;
  const addButton = (
    <Button onClick={() => setDialog({ type: 'add' })} disabled={isFull}>
      <PlusIcon /> Add address
    </Button>
  );

  return (
    <>
      <PageHeader title="Delivery addresses" action={addresses?.length > 0 && addButton}>
        {isFull
          ? `You have saved ${MAX_ADDRESSES} addresses, which is the most you can keep. Delete one to add another.`
          : 'We suggest your default address first at checkout.'}
      </PageHeader>

      {!addresses && !error && (
        <div className="grid gap-4 md:grid-cols-2" role="status" aria-label="Loading addresses">
          <Skeleton className="h-52 rounded-xl" />
          <Skeleton className="h-52 rounded-xl" />
        </div>
      )}
      {!addresses && error && <ErrorState error={error} onRetry={refetch} />}
      {addresses?.length === 0 && (
        <EmptyState icon={MapPinIcon} title="No addresses yet" action={addButton}>
          Add the place you want your orders delivered to. The first one becomes your default.
        </EmptyState>
      )}
      {addresses?.length > 0 && (
        <ul className="grid gap-4 md:grid-cols-2">
          {addresses.map((address) => (
            <AddressCard
              key={address._id}
              address={address}
              onEdit={() => setDialog({ type: 'edit', address })}
              onDelete={() => setDialog({ type: 'delete', address })}
            />
          ))}
        </ul>
      )}

      {(dialog?.type === 'add' || dialog?.type === 'edit') && (
        <Dialog open onOpenChange={(open) => !open && close()}>
          <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>{dialog.address ? 'Edit address' : 'Add an address'}</DialogTitle>
              <DialogDescription>We deliver inside Egypt only.</DialogDescription>
            </DialogHeader>
            <AddressForm
              address={dialog.address}
              user={user}
              onCancel={close}
              onSaved={() => {
                close();
                toast.success(dialog.address ? 'Address saved' : 'Address added');
              }}
            />
          </DialogContent>
        </Dialog>
      )}
      {dialog?.type === 'delete' && <DeleteDialog address={dialog.address} onClose={close} />}
    </>
  );
}
