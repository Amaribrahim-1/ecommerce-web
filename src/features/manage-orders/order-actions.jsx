import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ConfirmDialog, DialogActions, FormDialog } from '@/components/shared/dialogs';
import { FormAlert, TextareaField, TextField } from '@/components/shared/form';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import { errorMessage } from '@/lib/api-error';
import { formatMoney } from '@/lib/format';
import { showApiError } from '@/lib/form-errors';
import { optionalText, requiredText } from '@/lib/validation';
import { STEPS, stepsOf } from './actions';
import { useOrderAction } from './api';

const MOVED_ON = 'Someone else has just changed this order. The page shows where it is now.';

// 409: the button belongs to a state that the order has left. The page behind
// has read it again already, so there is nothing to correct in a dialog.
const isStale = (error) => error.status === 409;

function useAct(order) {
  const { mutateAsync, isPending } = useOrderAction(order._id);
  const act = async (action, values) => {
    try {
      await mutateAsync({ action, values });
      toast.success(`${order.orderNumber} ${STEPS[action].done}`);
    } catch (error) {
      if (!isStale(error)) throw error;
      toast.error(MOVED_ON);
    }
  };
  return { act, isPending };
}

const shipSchema = z.object({
  carrier: optionalText('Courier', 100),
  trackingNote: optionalText('Note', 500),
});
const cancelSchema = z.object({ reason: requiredText('Reason', 500) });

function ActionForm({ order, action, schema, defaultValues, onClose, children, ...dialog }) {
  const { act, isPending } = useAct(order);
  const form = useForm({ resolver: zodResolver(schema), defaultValues });
  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const filled = Object.entries(values).filter(([, value]) => value !== '');
      await act(action, Object.fromEntries(filled));
      onClose();
    } catch (error) {
      showApiError(error, { setError: form.setError, fields: Object.keys(defaultValues) });
    }
  });
  const isCancel = action === 'cancelled';
  return (
    <FormDialog {...dialog} onClose={onClose}>
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <FormAlert form={form} />
          {children(form)}
          <DialogActions
            pending={isPending}
            submitLabel={STEPS[action].label}
            cancelLabel={isCancel ? 'Keep order' : 'Not yet'}
            variant={isCancel ? 'destructive' : 'default'}
            onCancel={onClose}
          />
        </FieldGroup>
      </form>
    </FormDialog>
  );
}

function ShipDialog({ order, onClose }) {
  return (
    <ActionForm
      order={order}
      action="shipped"
      schema={shipSchema}
      defaultValues={{ carrier: '', trackingNote: '' }}
      title="Ship this order?"
      description="After this nobody can cancel it. The customer sees what you write here."
      onClose={onClose}
    >
      {(form) => (
        <>
          <TextField form={form} name="carrier" label="Courier" optional autoComplete="off" />
          <TextareaField
            form={form}
            name="trackingNote"
            label="Note for the customer"
            hint="A tracking number, or when to expect the courier."
            optional
            rows={2}
          />
        </>
      )}
    </ActionForm>
  );
}

function CancelDialog({ order, onClose }) {
  return (
    <ActionForm
      order={order}
      action="cancelled"
      schema={cancelSchema}
      defaultValues={{ reason: '' }}
      title="Cancel this order?"
      description="The items go back in stock and the customer pays nothing. You cannot undo it."
      onClose={onClose}
    >
      {(form) => (
        <TextareaField
          form={form}
          name="reason"
          label="Reason"
          hint="The customer sees it on their order."
          rows={3}
        />
      )}
    </ActionForm>
  );
}

const QUESTIONS = {
  delivered: {
    title: 'Is this order delivered?',
    text: () => 'Its days for a return start now. You confirm the cash in the next step.',
  },
  paid: {
    title: 'Did the store get the cash?',
    text: ({ total }) =>
      `Confirm only when you have all of ${formatMoney(total)}. Your name is saved with it, and you cannot undo it.`,
  },
};

function QuestionDialog({ order, action, onClose }) {
  const { act } = useAct(order);
  const { title, text } = QUESTIONS[action];
  return (
    <ConfirmDialog
      title={title}
      confirmLabel={STEPS[action].label}
      cancelLabel="Not yet"
      onConfirm={() => act(action)}
      onClose={onClose}
    >
      <p>{text(order)}</p>
    </ConfirmDialog>
  );
}

// Confirming and packing take one click: nothing that matters is lost if they
// come a minute early. The other steps ask first.
export function OrderActions({ order }) {
  const [dialog, setDialog] = useState(null);
  const { act, isPending } = useAct(order);
  const { next, canCancel } = stepsOf(order);
  if (!next && !canCancel && !dialog) return null;

  const asks = next === 'shipped' || next in QUESTIONS;
  const onNext = async () => {
    if (asks) {
      setDialog(next);
      return;
    }
    try {
      await act(next);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };
  const close = () => setDialog(null);

  return (
    <div className="mt-6 flex flex-wrap gap-3">
      {next && (
        <Button onClick={onNext} disabled={isPending} aria-busy={isPending}>
          {isPending && <Spinner aria-hidden="true" role={undefined} />} {STEPS[next].label}
        </Button>
      )}
      {canCancel && (
        <Button variant="destructive" onClick={() => setDialog('cancelled')} disabled={isPending}>
          {STEPS.cancelled.label}
        </Button>
      )}
      {dialog === 'shipped' && <ShipDialog order={order} onClose={close} />}
      {dialog === 'cancelled' && <CancelDialog order={order} onClose={close} />}
      {dialog in QUESTIONS && <QuestionDialog order={order} action={dialog} onClose={close} />}
    </div>
  );
}
