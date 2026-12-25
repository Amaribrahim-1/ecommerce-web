import { zodResolver } from '@hookform/resolvers/zod';
import {
  EyeIcon,
  EyeOffIcon,
  HistoryIcon,
  PackagePlusIcon,
  PencilIcon,
  PlusIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { DialogActions, FormDialog } from '@/components/shared/dialogs';
import { FormAlert } from '@/components/shared/form';
import { RowActions, Rows } from '@/components/shared/rows';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import { useAuth } from '@/features/auth/api';
import { errorMessage } from '@/lib/api-error';
import { formatMoney } from '@/lib/format';
import { showApiError } from '@/lib/form-errors';
import { ROLES } from '@/lib/roles';
import { useAddVariant, useUpdateVariant } from './api';
import { unitsLabel, variantName } from './product-facts';
import { emptyVariant, toVariantValues, variantChanges } from './requests';
import { newVariantSchema, variantChangesSchema } from './schemas';
import { StockDialog } from './stock-dialog';
import { NewVariantFields, VariantFields } from './variant-fields';

const conflicts = [
  [/size and color/i, 'size', 'This product already has a variant with this color and size.'],
  [/sku/i, 'sku', 'This SKU is already in use. Every variant needs its own.'],
  [/not found/i, 'root', 'This product or variant was deleted. Go back to the list.'],
];

function AddVariantDialog({ product, onClose }) {
  const addVariant = useAddVariant(product._id);
  const form = useForm({ resolver: zodResolver(newVariantSchema), defaultValues: emptyVariant });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const { variant, stockFailed } = await addVariant.mutateAsync(values);
      if (stockFailed) {
        toast.warning(`${variant.sku} was added, but its stock was not saved`, {
          description: 'Press "Set first stock" next to it to try again.',
          duration: 12_000,
        });
      } else {
        toast.success(`${variant.sku} was added`);
      }
      onClose();
    } catch (error) {
      showApiError(error, {
        setError: form.setError,
        fields: Object.keys(newVariantSchema.shape),
        conflicts,
      });
    }
  });

  return (
    <FormDialog title="Add a variant" description={product.title} onClose={onClose}>
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <FormAlert form={form} />
          <NewVariantFields form={form} />
          <DialogActions
            pending={addVariant.isPending}
            submitLabel="Add variant"
            onCancel={onClose}
          />
        </FieldGroup>
      </form>
    </FormDialog>
  );
}

function EditVariantDialog({ product, variant, onClose }) {
  const [opened] = useState(variant);
  const updateVariant = useUpdateVariant(product._id, variant._id);
  const form = useForm({
    resolver: zodResolver(variantChangesSchema),
    defaultValues: toVariantValues(opened),
  });

  const onSubmit = form.handleSubmit(async (values) => {
    const changes = variantChanges(opened, values);
    try {
      if (Object.keys(changes).length > 0) {
        await updateVariant.mutateAsync(changes);
        toast.success(`${variant.sku} is saved`);
      }
      onClose();
    } catch (error) {
      showApiError(error, {
        setError: form.setError,
        fields: Object.keys(variantChangesSchema.shape),
        conflicts,
      });
    }
  });

  return (
    <FormDialog
      title="Edit variant"
      description={`${variant.sku}. The SKU cannot change. For another one, add a new variant and hide this one.`}
      onClose={onClose}
    >
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <FormAlert form={form} />
          <div className="grid gap-4 sm:grid-cols-3">
            <VariantFields form={form} />
          </div>
          <DialogActions
            pending={updateVariant.isPending}
            submitLabel="Save changes"
            onCancel={onClose}
          />
        </FieldGroup>
      </form>
    </FormDialog>
  );
}

function VariantRow({ product, variant, isAdmin, onEdit, onStock }) {
  const { _id, sku, price, stock, isActive, initialStockSet } = variant;
  const updateVariant = useUpdateVariant(product._id, _id);
  const toggle = () =>
    updateVariant.mutate(
      { isActive: !isActive },
      {
        onSuccess: () => toast.success(isActive ? `${sku} is hidden` : `${sku} is on sale again`),
        onError: (error) => toast.error(errorMessage(error)),
      },
    );
  const ToggleIcon = isActive ? EyeOffIcon : EyeIcon;

  return (
    <li className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <h3 className="flex flex-wrap items-center gap-2 font-medium">
            {variantName(variant)}
            {!isActive && <Badge variant="outline">Hidden</Badge>}
          </h3>
          <p className="text-sm text-muted-foreground">{sku}</p>
        </div>
        <dl className="flex gap-6 text-sm tabular-nums sm:text-right">
          <div>
            <dt className="text-muted-foreground">Price</dt>
            <dd className="font-medium">{formatMoney(price)}</dd>
          </div>
          <div className="sm:min-w-20">
            <dt className="text-muted-foreground">Stock</dt>
            <dd className={stock === 0 ? 'font-medium text-destructive' : 'font-medium'}>
              {unitsLabel(stock)}
            </dd>
          </div>
        </dl>
      </div>
      <RowActions className="mt-3">
        <Button
          variant={initialStockSet ? 'ghost' : 'secondary'}
          size="sm"
          className={initialStockSet ? undefined : 'ml-3'}
          onClick={onStock}
          aria-label={`${initialStockSet ? 'Change stock' : 'Set first stock'} of ${sku}`}
        >
          <PackagePlusIcon /> {initialStockSet ? 'Change stock' : 'Set first stock'}
        </Button>
        <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`Edit ${sku}`}>
          <PencilIcon /> Edit
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={toggle}
          disabled={updateVariant.isPending}
          aria-label={`${isActive ? 'Hide' : 'Show'} ${sku}`}
        >
          {updateVariant.isPending ? <Spinner /> : <ToggleIcon />} {isActive ? 'Hide' : 'Show'}
        </Button>
        {isAdmin && (
          <Button asChild variant="ghost" size="sm">
            <Link
              to={`/dashboard/audit-log?entityType=Variant&entityId=${_id}`}
              aria-label={`History of ${sku}`}
            >
              <HistoryIcon /> History
            </Link>
          </Button>
        )}
      </RowActions>
    </li>
  );
}

export function VariantsSection({ product }) {
  const { user } = useAuth();
  // null, or { type: 'add' | 'edit' | 'stock', id }. The id, not the variant, so
  // an open dialog always shows the newest stock.
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  const { variants } = product;
  const current = variants.find(({ _id }) => _id === dialog?.id);

  return (
    <section aria-labelledby="variants-title">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="variants-title" className="font-heading text-xl font-semibold">
            Variants and stock
          </h2>
          <p className="text-sm text-muted-foreground">
            Changes here are saved at once, and prices and stock go in the audit log.
          </p>
        </div>
        <Button variant="outline" onClick={() => setDialog({ type: 'add' })}>
          <PlusIcon /> Add variant
        </Button>
      </div>
      <Rows>
        {variants.map((variant) => (
          <VariantRow
            key={variant._id}
            product={product}
            variant={variant}
            isAdmin={user.role === ROLES.ADMIN}
            onEdit={() => setDialog({ type: 'edit', id: variant._id })}
            onStock={() => setDialog({ type: 'stock', id: variant._id })}
          />
        ))}
      </Rows>

      {dialog?.type === 'add' && <AddVariantDialog product={product} onClose={close} />}
      {dialog?.type === 'edit' && current && (
        <EditVariantDialog product={product} variant={current} onClose={close} />
      )}
      {dialog?.type === 'stock' && current && <StockDialog variant={current} onClose={close} />}
    </section>
  );
}
