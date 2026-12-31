import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { DialogActions, FormDialog } from '@/components/shared/dialogs';
import { FormAlert, TextareaField } from '@/components/shared/form';
import { FieldError, FieldGroup, FieldLegend, FieldSet } from '@/components/ui/field';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { variantLabel } from '@/features/catalog/variants';
import { showApiError } from '@/lib/form-errors';
import { useRequestReturn } from './api';
import { chosenItems, returnRefusal, returnSchema } from './return-form';

function QuantitiesField({ form, items }) {
  const { errors } = form.formState;
  const message = errors.quantities?.root?.message ?? errors.quantities?.message;
  return (
    <FieldSet aria-describedby={message && 'quantities-error'}>
      <FieldLegend variant="label">What do you want to return?</FieldLegend>
      <FieldError id="quantities-error">{message}</FieldError>
      <ul className="divide-y">
        {items.map((item, index) => (
          <li key={item.variantId} className="flex items-center justify-between gap-4 py-2">
            <Label
              htmlFor={`return-${index}`}
              className="block min-w-0 leading-snug font-normal [overflow-wrap:anywhere]"
            >
              {item.title}
              <span className="block text-muted-foreground">{variantLabel(item)}</span>
            </Label>
            <NativeSelect
              id={`return-${index}`}
              className="w-28 shrink-0"
              {...form.register(`quantities.${index}`)}
            >
              <NativeSelectOption value="0">None</NativeSelectOption>
              {Array.from({ length: item.quantity }, (_, count) => (
                <NativeSelectOption key={count} value={String(count + 1)}>
                  {`${count + 1} of ${item.quantity}`}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </li>
        ))}
      </ul>
    </FieldSet>
  );
}

// `items`: the lines that can still be returned, with the units left of each.
export function ReturnDialog({ orderId, items, onClose }) {
  const requestReturn = useRequestReturn(orderId);
  const form = useForm({
    resolver: zodResolver(returnSchema),
    // With one unit in the order there is nothing to choose.
    defaultValues: {
      quantities: items.map(({ quantity }) => (items.length === 1 && quantity === 1 ? '1' : '0')),
      reason: '',
    },
  });

  const onSubmit = form.handleSubmit(async ({ quantities, reason }) => {
    try {
      await requestReturn.mutateAsync({ items: chosenItems(items, quantities), reason });
      toast.success('We have your request');
      onClose();
    } catch (error) {
      const refusal = returnRefusal(error);
      if (refusal) form.setError('root', { type: 'server', message: refusal });
      else showApiError(error, { setError: form.setError, fields: ['reason'] });
    }
  });

  return (
    <FormDialog
      title="Return items"
      description="We read your request, then contact you to collect the items."
      onClose={onClose}
    >
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <FormAlert form={form} />
          <QuantitiesField form={form} items={items} />
          <TextareaField form={form} name="reason" label="What is wrong with them?" rows={3} />
          <DialogActions
            pending={requestReturn.isPending}
            submitLabel="Send request"
            onCancel={onClose}
          />
        </FieldGroup>
      </form>
    </FormDialog>
  );
}
