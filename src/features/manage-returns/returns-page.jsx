import { zodResolver } from '@hookform/resolvers/zod';
import { Undo2Icon } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { ConfirmDialog, DialogActions, FormDialog } from '@/components/shared/dialogs';
import { FormAlert, TextareaField } from '@/components/shared/form';
import { PageHeader } from '@/components/shared/page';
import { PagedList } from '@/components/shared/paged-list';
import { EmptyState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { RefundBadge, ReturnStatusBadge } from '@/features/returns/return-badges';
import { ReturnItems } from '@/features/returns/return-items';
import { refundAmountText, RETURN_LABELS } from '@/features/returns/status';
import { errorMessage } from '@/lib/api-error';
import { formatDateTime, formatMoney } from '@/lib/format';
import { showApiError } from '@/lib/form-errors';
import { readOption, readPage } from '@/lib/url-params';
import { useUrlFilters } from '@/lib/use-url-filters';
import { requiredText } from '@/lib/validation';
import { useStaffReturns, useUpdateReturn } from './api';

const readFilters = (params) => ({
  status: readOption(params, 'status', Object.keys(RETURN_LABELS)),
  page: readPage(params),
});

// The next steps of a request. The API checks each one again.
const STEPS = {
  approve: {
    label: 'Approve',
    title: 'Take these items back?',
    text: 'Contact the customer to collect them. Money is returned only after you have the items.',
    changes: { status: 'approved' },
    done: 'The return is approved',
  },
  // Asks for a reason, so it has a dialog of its own (RefuseDialog).
  refuse: { label: 'Refuse', destructive: true },
  // Asks what happens to the stock, so it has a dialog of its own (ReceiveDialog).
  receive: { label: 'Items received' },
  refund: {
    label: 'Confirm refund',
    title: 'Did the customer get the money?',
    text: 'The dashboard sends no money. Confirm only after you gave it back yourself.',
    changes: { refundStatus: 'refunded_manually' },
    done: 'The refund is confirmed',
  },
};

// No money goes back for an order whose cash nobody confirmed.
const waitsForCash = ({ refundStatus, orderPaymentStatus }) =>
  refundStatus === 'pending' && orderPaymentStatus !== 'paid';

function stepsOf(request) {
  const { status, refundStatus } = request;
  if (status === 'requested') return ['approve', 'refuse'];
  if (status === 'approved') return ['receive'];
  if (status === 'received' && refundStatus === 'pending' && !waitsForCash(request)) {
    return ['refund'];
  }
  return [];
}

function ReturnRow({ request, onStep }) {
  const { orderId, orderNumber, customer, items, reason, status, refundStatus, createdAt } =
    request;
  const { rejectionReason, restocked } = request;
  const refund = refundAmountText(request);
  const steps = stepsOf(request);
  return (
    <li className="space-y-2 p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <h2 className="font-medium">{customer?.name ?? 'Customer'}</h2>
          <p className="text-sm text-muted-foreground tabular-nums">
            {[formatDateTime(createdAt), customer?.phone].filter(Boolean).join(', ')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <RefundBadge status={refundStatus} />
          <ReturnStatusBadge status={status} />
        </div>
      </div>
      <ReturnItems items={items} showSku />
      <p className="text-sm [overflow-wrap:anywhere]">{`“${reason}”`}</p>
      {refund && <p className="text-sm font-medium tabular-nums">{refund}</p>}
      {typeof restocked === 'boolean' && (
        <p className="text-sm text-muted-foreground">
          {restocked ? 'The items are back in stock.' : 'The items were not put back into stock.'}
        </p>
      )}
      {rejectionReason && (
        <p className="text-sm [overflow-wrap:anywhere] text-muted-foreground">
          {`Refused because: ${rejectionReason}`}
        </p>
      )}
      {waitsForCash(request) && (
        <p className="text-sm font-medium">
          Open the order and confirm its cash. Then you can confirm the refund here.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {steps.map((step) => (
          <Button
            key={step}
            size="sm"
            variant={STEPS[step].destructive ? 'destructive' : 'default'}
            onClick={() => onStep(step, request)}
            aria-label={`${STEPS[step].label}, order ${orderNumber}`}
          >
            {STEPS[step].label}
          </Button>
        ))}
        <Button asChild variant="link" size="sm" className={steps.length === 0 ? '-ml-3' : ''}>
          <Link to={`/dashboard/orders/${orderId}`}>{`Order ${orderNumber ?? ''}`}</Link>
        </Button>
      </div>
    </li>
  );
}

const MOVED_ON = 'Someone else has just changed this return. The list shows where it is now.';

const describeRefusal = (error) =>
  error.status === 409
    ? 'Someone else has just changed this return. Close this window to see where it is now.'
    : errorMessage(error);

const refuseSchema = z.object({ rejectionReason: requiredText('Reason', 500) });

function RefuseDialog({ request, onClose }) {
  const updateReturn = useUpdateReturn();
  const form = useForm({
    resolver: zodResolver(refuseSchema),
    defaultValues: { rejectionReason: '' },
  });

  const onSubmit = form.handleSubmit(async ({ rejectionReason }) => {
    const changes = { status: 'rejected', rejectionReason };
    try {
      await updateReturn.mutateAsync({ id: request._id, changes });
      toast.success('The return is refused');
      onClose();
    } catch (error) {
      if (error.status === 409) {
        toast.error(MOVED_ON);
        onClose();
        return;
      }
      showApiError(error, { setError: form.setError, fields: ['rejectionReason'] });
    }
  });

  return (
    <FormDialog title="Refuse this return?" description="You cannot undo it." onClose={onClose}>
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <FormAlert form={form} />
          <TextareaField
            form={form}
            name="rejectionReason"
            label="Reason"
            hint="The customer sees it on their order."
            rows={3}
          />
          <DialogActions
            pending={updateReturn.isPending}
            submitLabel="Refuse"
            cancelLabel="Not yet"
            variant="destructive"
            onCancel={onClose}
          />
        </FieldGroup>
      </form>
    </FormDialog>
  );
}

function ReceiveDialog({ request, onClose }) {
  const updateReturn = useUpdateReturn();
  const [restock, setRestock] = useState(true);
  return (
    <ConfirmDialog
      title="Are the items back in the store?"
      confirmLabel={STEPS.receive.label}
      cancelLabel="Not yet"
      fields={
        <div>
          <Label className="flex min-h-10 cursor-pointer items-center gap-2.5 leading-snug">
            <input
              type="checkbox"
              className="size-5 shrink-0 accent-primary"
              checked={restock}
              onChange={(event) => setRestock(event.target.checked)}
              aria-describedby="restock-hint"
            />
            Put the items back into stock
          </Label>
          <p id="restock-hint" className="text-sm text-muted-foreground">
            Uncheck it for items that came back damaged.
          </p>
        </div>
      }
      onConfirm={async () => {
        const changes = { status: 'received', restock };
        await updateReturn.mutateAsync({ id: request._id, changes });
        toast.success(
          restock
            ? 'The items are received and back in stock. The refund is next.'
            : 'The items are received, not put back into stock. The refund is next.',
        );
      }}
      onClose={onClose}
      describeError={describeRefusal}
    >
      <p>Then the money for them is owed to the customer.</p>
    </ConfirmDialog>
  );
}

function StepDialog({ step, request, onClose }) {
  const updateReturn = useUpdateReturn();
  let { title, text } = STEPS[step];
  const { label, changes, done } = STEPS[step];
  // How much to hand back, when the API says it.
  if (step === 'refund' && typeof request.refundAmount === 'number') {
    const amount = formatMoney(request.refundAmount);
    title = `Did the customer get ${amount}?`;
    text = `${amount} is the price of these items less their share of any discount, without the delivery fee. The dashboard sends no money: confirm only after you gave it back yourself.`;
  }
  return (
    <ConfirmDialog
      title={title}
      confirmLabel={label}
      cancelLabel="Not yet"
      onConfirm={async () => {
        await updateReturn.mutateAsync({ id: request._id, changes });
        toast.success(done);
      }}
      onClose={onClose}
      describeError={describeRefusal}
    >
      <p>{text}</p>
    </ConfirmDialog>
  );
}

export default function ReturnsPage() {
  const { filters, change, linkTo } = useUrlFilters('/dashboard/returns', readFilters);
  const query = useStaffReturns(filters);
  const { data } = query;
  const [dialog, setDialog] = useState(null);

  return (
    <>
      <PageHeader title="Returns">
        Items that customers want to give back after delivery. The order and its payment never
        change.
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <NativeSelect
          aria-label="Status"
          className="w-full sm:w-56"
          value={filters.status}
          onChange={(event) => change({ status: event.target.value })}
        >
          <NativeSelectOption value="">All returns</NativeSelectOption>
          {Object.entries(RETURN_LABELS).map(([value, label]) => (
            <NativeSelectOption key={value} value={value}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <p role="status" className="text-sm text-muted-foreground">
          {data && `${data.total} ${data.total === 1 ? 'return' : 'returns'}`}
        </p>
      </div>
      <PagedList
        query={query}
        items={data?.requests}
        page={filters.page}
        linkTo={linkTo}
        icon={Undo2Icon}
        loadingLabel="Loading returns"
        skeletonClassName="h-40"
        renderItem={(request) => (
          <ReturnRow
            key={request._id}
            request={request}
            onStep={(step, target) => setDialog({ step, request: target })}
          />
        )}
        empty={
          filters.status ? (
            <EmptyState
              icon={Undo2Icon}
              title="No returns with this status"
              action={
                <Button asChild variant="outline">
                  <Link to="/dashboard/returns">Show all returns</Link>
                </Button>
              }
            >
              Choose another status, or look at all of them.
            </EmptyState>
          ) : (
            <EmptyState icon={Undo2Icon} title="No returns">
              A customer can ask for one from the page of a delivered order.
            </EmptyState>
          )
        }
      />
      {dialog?.step === 'refuse' && (
        <RefuseDialog request={dialog.request} onClose={() => setDialog(null)} />
      )}
      {dialog?.step === 'receive' && (
        <ReceiveDialog request={dialog.request} onClose={() => setDialog(null)} />
      )}
      {(dialog?.step === 'approve' || dialog?.step === 'refund') && (
        <StepDialog {...dialog} onClose={() => setDialog(null)} />
      )}
    </>
  );
}
