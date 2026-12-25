import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { DialogActions, FormDialog } from '@/components/shared/dialogs';
import { FormAlert, SelectField, TextareaField, TextField } from '@/components/shared/form';
import { FieldGroup } from '@/components/ui/field';
import { NativeSelectOption } from '@/components/ui/native-select';
import { showApiError } from '@/lib/form-errors';
import { useAdjustStock } from './api';
import { unitsLabel, variantName } from './product-facts';
import { stockSchema } from './schemas';
import { STOCK_REASONS, stockChange } from './stock-reasons';

export function StockDialog({ variant, onClose }) {
  const { _id, sku, stock, initialStockSet } = variant;
  const adjustStock = useAdjustStock(_id);
  const isFirst = !initialStockSet;
  const form = useForm({
    resolver: zodResolver(stockSchema),
    defaultValues: {
      reason: isFirst ? 'initial_stock' : 'restock',
      direction: 'out',
      units: '',
      note: '',
    },
  });
  const typed = useWatch({ control: form.control });
  const isCorrection = typed.reason === 'correction';
  const units = /^\d{1,6}$/.test(typed.units.trim()) ? Number(typed.units) : 0;
  const next = stock + stockChange({ ...typed, units });

  const onSubmit = form.handleSubmit(async ({ note, ...values }) => {
    const change = stockChange(values);
    try {
      const saved = await adjustStock.mutateAsync({ change, reason: values.reason, note });
      toast.success(`${sku} now has ${unitsLabel(saved.variant.stock)}`);
      onClose();
    } catch (error) {
      if (error.status === 409 && /initial/i.test(error.message)) {
        // The form was made for the other case, so it cannot be fixed in place.
        toast.error(
          isFirst
            ? `Someone just set the first stock of ${sku}. Open its stock again to change it.`
            : `Set the first stock of ${sku} before you change it.`,
        );
        onClose();
        return;
      }
      showApiError(error, {
        setError: form.setError,
        fields: ['units', 'reason', 'note'],
        rename: { change: 'units' },
        conflicts: [
          [/not enough/i, 'units', 'There are not that many left. The count above is up to date.'],
          [/variant/i, 'root', 'This variant was deleted. Close this window.'],
        ],
      });
    }
  });

  return (
    <FormDialog
      title={isFirst ? 'Set the first stock' : 'Change stock'}
      description={`${variantName(variant)}, ${sku}`}
      onClose={onClose}
    >
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <FormAlert form={form} />
          <p className="flex flex-wrap gap-x-6 rounded-lg bg-secondary p-3 text-secondary-foreground tabular-nums">
            <span>{`Now: ${unitsLabel(stock)}`}</span>
            <span role="status">{units > 0 && next >= 0 && `After this: ${unitsLabel(next)}`}</span>
          </p>
          {!isFirst && (
            <SelectField form={form} name="reason" label="What happened?">
              {Object.entries(STOCK_REASONS)
                .filter(([reason]) => reason !== 'initial_stock')
                .map(([reason, { label }]) => (
                  <NativeSelectOption key={reason} value={reason}>
                    {label}
                  </NativeSelectOption>
                ))}
            </SelectField>
          )}
          {isCorrection && (
            <SelectField form={form} name="direction" label="The count should be">
              <NativeSelectOption value="out">Lower</NativeSelectOption>
              <NativeSelectOption value="in">Higher</NativeSelectOption>
            </SelectField>
          )}
          <TextField
            form={form}
            name="units"
            label={isCorrection ? 'By how many units?' : 'How many units?'}
            inputMode="numeric"
            autoComplete="off"
          />
          <TextareaField
            form={form}
            name="note"
            label="Note"
            optional
            rows={2}
            hint="Saved in the audit log with your name."
          />
          <DialogActions
            pending={adjustStock.isPending}
            submitLabel={isFirst ? 'Set stock' : 'Change stock'}
            onCancel={onClose}
          />
        </FieldGroup>
      </form>
    </FormDialog>
  );
}
