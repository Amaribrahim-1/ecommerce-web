import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DialogActions } from '@/components/shared/dialogs';
import { FormAlert, MoneyField, TextField } from '@/components/shared/form';
import {
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field';
import { Label } from '@/components/ui/label';
import { toPounds } from '@/lib/format';
import { showApiError } from '@/lib/form-errors';
import { GOVERNORATES } from '@/lib/governorates';
import { poundsText, titleText } from '@/lib/validation';
import { useSaveZone } from './api';
import { takenBy, takenGovernorate } from './coverage';

const schema = z.object({
  name: titleText('Name', 50),
  fee: poundsText('Fee', { min: 0 }),
  governorates: z.array(z.string()).min(1, { error: 'Choose at least one governorate' }),
});

function GovernoratesField({ form, owners }) {
  const error = form.formState.errors.governorates;
  return (
    <FieldSet aria-describedby={error && 'governorates-error'}>
      <FieldLegend variant="label">Governorates</FieldLegend>
      <FieldError id="governorates-error">{error?.message}</FieldError>
      <div className="grid gap-x-4 sm:grid-cols-2">
        {Object.entries(GOVERNORATES).map(([code, name]) => {
          const owner = owners.get(code);
          return (
            <Label
              key={code}
              className="flex min-h-10 cursor-pointer items-center gap-2.5 py-1 leading-snug font-normal has-disabled:cursor-not-allowed has-disabled:text-muted-foreground"
            >
              <input
                type="checkbox"
                value={code}
                disabled={Boolean(owner)}
                className="size-5 shrink-0 accent-primary"
                {...form.register('governorates')}
              />
              <span>
                {name}
                {owner && <span className="text-xs">{` (in ${owner.name})`}</span>}
              </span>
            </Label>
          );
        })}
      </div>
      {owners.size > 0 && (
        <FieldDescription>
          A governorate can be in one active zone only. To move it, take it out of the other zone
          first.
        </FieldDescription>
      )}
    </FieldSet>
  );
}

export function ZoneForm({ zone, zones, onSaved, onCancel }) {
  const saveZone = useSaveZone();
  // A stopped zone does not hold its governorates, so nothing is taken for it.
  const owners = zone && !zone.isActive ? new Map() : takenBy(zones, zone?._id);
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: zone?.name ?? '',
      fee: zone ? toPounds(zone.fee) : '',
      governorates: zone?.governorates ?? [],
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await saveZone.mutateAsync({ id: zone?._id, values });
      onSaved(values.name);
    } catch (error) {
      const taken = takenGovernorate(error.message);
      showApiError(error, {
        setError: form.setError,
        fields: Object.keys(schema.shape),
        conflicts: [
          [
            /another active shipping zone/i,
            'governorates',
            `${taken} was just added to another zone. Take it out of one of them.`,
          ],
          [/\bname\b/i, 'name', 'There is already a zone with this name.'],
          [/not found/i, 'root', 'This zone was deleted by someone else. Close this window.'],
        ],
      });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <FieldGroup>
        <FormAlert form={form} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            form={form}
            name="name"
            label="Name"
            autoComplete="off"
            hint="Only staff see it."
          />
          <MoneyField form={form} name="fee" label="Delivery fee" hint="0 means free delivery." />
        </div>
        <GovernoratesField form={form} owners={owners} />
        <DialogActions
          pending={saveZone.isPending}
          submitLabel={zone ? 'Save changes' : 'Add zone'}
          onCancel={onCancel}
        />
      </FieldGroup>
    </form>
  );
}
