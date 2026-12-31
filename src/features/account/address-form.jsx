import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import {
  FormAlert,
  SelectField,
  SubmitButton,
  TextareaField,
  TextField,
} from '@/components/shared/form';
import { Button } from '@/components/ui/button';
import { NativeSelectOption } from '@/components/ui/native-select';
import { useDeliveryGovernorates } from '@/features/shipping/api';
import { showApiError } from '@/lib/form-errors';
import { formatMoney } from '@/lib/format';
import { GOVERNORATES } from '@/lib/governorates';
import { useSaveAddress } from './api';
import { addressSchema } from './schemas';

const fields = Object.keys(addressSchema.shape);

// An empty optional field is left out when adding and sent as null when
// editing: that is how the API removes a saved value.
function toRequest(values, isEdit) {
  const body = { ...values };
  for (const name of ['apartment', 'notes']) {
    if (body[name]) continue;
    if (isEdit) body[name] = null;
    else delete body[name];
  }
  return body;
}

// What the store says about the chosen governorate. Nothing until it knows.
function useDeliveryNote(control) {
  const code = useWatch({ control, name: 'governorate' });
  const { data } = useDeliveryGovernorates();
  if (!code || !data) return undefined;
  const found = data.find(({ governorate }) => governorate === code);
  if (!found) return 'We do not deliver there yet. You can still save the address.';
  return found.fee === 0
    ? 'Delivery there is free.'
    : `Delivery there costs ${formatMoney(found.fee)}.`;
}

export function AddressForm({ address, user, onSaved, onCancel }) {
  const saveAddress = useSaveAddress();
  const form = useForm({
    resolver: zodResolver(addressSchema),
    defaultValues: Object.fromEntries(
      fields.map((name) => [
        name,
        address?.[name] ??
          (address ? '' : ({ recipientName: user.name, phone: user.phone }[name] ?? '')),
      ]),
    ),
  });

  const deliveryNote = useDeliveryNote(form.control);

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const saved = await saveAddress.mutateAsync({
        id: address?._id,
        values: toRequest(values, Boolean(address)),
      });
      onSaved(saved.address);
    } catch (error) {
      showApiError(error, { setError: form.setError, fields });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      <div className="empty:hidden sm:col-span-2">
        <FormAlert form={form} />
      </div>
      <TextField
        form={form}
        name="label"
        label="Name this address"
        placeholder="Home, Work"
        className="sm:col-span-2"
      />
      <TextField form={form} name="recipientName" label="Recipient" autoComplete="name" />
      <TextField
        form={form}
        name="phone"
        label="Recipient's mobile"
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
      />
      <SelectField form={form} name="governorate" label="Governorate" hint={deliveryNote}>
        <NativeSelectOption value="" disabled>
          Choose one
        </NativeSelectOption>
        {Object.entries(GOVERNORATES).map(([code, name]) => (
          <NativeSelectOption key={code} value={code}>
            {name}
          </NativeSelectOption>
        ))}
      </SelectField>
      <TextField form={form} name="city" label="City or area" autoComplete="address-level2" />
      <TextField
        form={form}
        name="street"
        label="Street"
        autoComplete="address-line1"
        className="sm:col-span-2"
      />
      <TextField form={form} name="building" label="Building" />
      <TextField form={form} name="apartment" label="Floor and apartment" optional />
      <TextareaField
        form={form}
        name="notes"
        label="Directions for the courier"
        optional
        rows={2}
        className="sm:col-span-2"
      />
      <div className="sticky -bottom-5 -mx-5 -mb-5 flex justify-end gap-2 border-t bg-popover px-5 py-4 sm:col-span-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <SubmitButton pending={saveAddress.isPending}>
          {address ? 'Save changes' : 'Add address'}
        </SubmitButton>
      </div>
    </form>
  );
}
