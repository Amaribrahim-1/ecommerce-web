import { useState } from 'react';
import { SubmitButton } from '@/components/shared/form';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { errorMessage } from '@/lib/api-error';
import { useReturnFocus } from '@/lib/use-return-focus';

// Asks before a change. `onConfirm` returns a promise: the dialog waits for it,
// closes when it works, and stays open with the reason when it does not.
// Without `onConfirm` it only explains why something cannot be done.
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  extraAction,
  // Form controls of the question, between it and the buttons.
  fields,
  onConfirm,
  onClose,
  describeError = errorMessage,
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const returnFocus = useReturnFocus();

  const confirm = async () => {
    setPending(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (failure) {
      setError(failure);
      setPending(false);
    }
  };

  return (
    <AlertDialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <AlertDialogContent
        className="data-[size=default]:sm:max-w-md"
        onCloseAutoFocus={returnFocus}
      >
        <AlertDialogHeader>
          <AlertDialogTitle className="[overflow-wrap:anywhere]">{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2">{children}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {fields}
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {describeError(error)}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{cancelLabel}</AlertDialogCancel>
          {extraAction}
          {onConfirm && (
            <Button
              variant={destructive ? 'destructive' : 'default'}
              onClick={confirm}
              disabled={pending}
              aria-busy={pending}
            >
              {pending && <Spinner aria-hidden="true" role={undefined} />} {confirmLabel}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function FormDialog({ title, description, onClose, children }) {
  const returnFocus = useReturnFocus();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl"
        onCloseAutoFocus={returnFocus}
      >
        <DialogHeader>
          <DialogTitle className="pr-8 [overflow-wrap:anywhere]">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

// The last row of a form in a FormDialog. It stays in view when the form is
// taller than the screen.
export function DialogActions({
  pending,
  submitLabel,
  cancelLabel = 'Cancel',
  onCancel,
  ...submitProps
}) {
  return (
    <div className="sticky -bottom-5 z-10 -mx-5 -mb-5 flex justify-end gap-2 border-t bg-popover px-5 py-4">
      <Button type="button" variant="outline" onClick={onCancel}>
        {cancelLabel}
      </Button>
      <SubmitButton pending={pending} {...submitProps}>
        {submitLabel}
      </SubmitButton>
    </div>
  );
}
