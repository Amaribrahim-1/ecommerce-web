import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { FormDialog } from '@/components/shared/dialogs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { AddressForm } from '@/features/account/address-form';
import { AddressText } from '@/features/account/address-text';
import { MAX_ADDRESSES } from '@/features/account/schemas';
import { useDeliveryGovernorates } from '@/features/shipping/api';
import { ProblemText, Section } from './section';

function AddressOption({ address, checked, isCovered, onChoose }) {
  return (
    <label className="flex cursor-pointer gap-3 rounded-lg border p-4 hover:bg-muted has-checked:border-primary has-checked:bg-secondary has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
      <input
        type="radio"
        name="address"
        className="mt-1 size-4 shrink-0 accent-primary outline-none"
        checked={checked}
        onChange={onChoose}
      />
      <span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">
        <span className="mb-1 flex flex-wrap items-center gap-2 text-base font-medium">
          {address.label}
          {address.isDefault && <Badge className="bg-saffron text-foreground">Default</Badge>}
        </span>
        <AddressText address={address} />
        {!isCovered && (
          <span className="mt-1 block font-medium text-destructive">No delivery here yet</span>
        )}
      </span>
    </label>
  );
}

export function AddressSection({ addresses, selectedId, onSelect, problem, user }) {
  const [adding, setAdding] = useState(false);
  const isFull = addresses?.length >= MAX_ADDRESSES;
  const { data: delivery } = useDeliveryGovernorates();
  const isCovered = ({ governorate }) =>
    !delivery || delivery.some((item) => item.governorate === governorate);

  return (
    <Section title="Where should we deliver?">
      {!addresses ? (
        <div role="status" aria-label="Loading addresses" className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-28 rounded-lg" />
          <Skeleton className="h-28 rounded-lg" />
        </div>
      ) : addresses.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Add an address first. The delivery fee depends on your governorate.
        </p>
      ) : (
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="sr-only">Delivery address</legend>
          {addresses.map((address) => (
            <AddressOption
              key={address._id}
              address={address}
              checked={address._id === selectedId}
              isCovered={isCovered(address)}
              onChoose={() => onSelect(address._id)}
            />
          ))}
        </fieldset>
      )}
      {problem && (
        <ProblemText className="mt-4" title={problem.message}>
          Choose another address, or add one in another governorate.
        </ProblemText>
      )}
      {addresses && !isFull && (
        <Button
          variant={addresses.length === 0 ? 'default' : 'outline'}
          className="mt-4"
          onClick={() => setAdding(true)}
        >
          <PlusIcon /> Add address
        </Button>
      )}
      {adding && (
        <FormDialog
          title="Add an address"
          description="We deliver inside Egypt only."
          onClose={() => setAdding(false)}
        >
          <AddressForm
            user={user}
            onCancel={() => setAdding(false)}
            onSaved={(address) => {
              onSelect(address._id);
              setAdding(false);
              toast.success('Address added');
            }}
          />
        </FormDialog>
      )}
    </Section>
  );
}
