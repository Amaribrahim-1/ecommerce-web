import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { DialogActions, FormDialog } from '@/components/shared/dialogs';
import { FormAlert, TextareaField } from '@/components/shared/form';
import { FieldGroup } from '@/components/ui/field';
import { showApiError } from '@/lib/form-errors';
import { optionalText } from '@/lib/validation';
import { useCancelOrder } from './api';

const cancelSchema = z.object({ reason: optionalText('Reason', 500) });

export function CancelOrderDialog({ order, onClose }) {
  const cancelOrder = useCancelOrder(order._id);
  const form = useForm({ resolver: zodResolver(cancelSchema), defaultValues: { reason: '' } });

  const onSubmit = form.handleSubmit(async ({ reason }) => {
    try {
      await cancelOrder.mutateAsync(reason);
      toast.success('Your order was cancelled');
      onClose();
    } catch (error) {
      if (error.status === 409) {
        // The page behind has read the order again and shows where it is now.
        toast.error('This order has moved on, so it can no longer be cancelled.');
        onClose();
        return;
      }
      showApiError(error, { setError: form.setError, fields: ['reason'] });
    }
  });

  return (
    <FormDialog
      title="Cancel this order?"
      description={`${order.orderNumber} will not be delivered and there is nothing to pay. You cannot undo it.`}
      onClose={onClose}
    >
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <FormAlert form={form} />
          <TextareaField
            form={form}
            name="reason"
            label="Why are you cancelling?"
            optional
            rows={2}
          />
          <DialogActions
            pending={cancelOrder.isPending}
            submitLabel="Cancel order"
            cancelLabel="Keep order"
            variant="destructive"
            onCancel={onClose}
          />
        </FieldGroup>
      </form>
    </FormDialog>
  );
}
