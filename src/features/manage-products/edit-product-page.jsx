import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeftIcon, EyeIcon, EyeOffIcon, PackageXIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/dialogs';
import { FormAlert, SubmitButton } from '@/components/shared/form';
import { LeaveGuard } from '@/components/shared/leave-guard';
import { PageHeader } from '@/components/shared/page';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { errorMessage } from '@/lib/api-error';
import { showApiError } from '@/lib/form-errors';
import { useDeleteProduct, useStaffProduct, useUpdateProduct } from './api';
import { DetailsFields } from './details-fields';
import { storeStatus, totalStock, unitsLabel } from './product-facts';
import { detailsChanges, isProductInput, toDetailsValues, toInputName } from './requests';
import { productDetailsSchema } from './schemas';
import { StatusBadge } from './status-badge';
import { VariantsSection } from './variants-section';

const conflicts = [
  [/category/i, 'categoryId', 'This category was just hidden or deleted. Choose another one.'],
  [/product/i, 'root', 'This product was deleted by someone else. Go back to the list.'],
];

function DetailsForm({ product }) {
  const updateProduct = useUpdateProduct(product._id);
  const form = useForm({
    resolver: zodResolver(productDetailsSchema),
    defaultValues: toDetailsValues(product),
  });
  const { isDirty, defaultValues } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    const changes = detailsChanges(defaultValues, values);
    try {
      if (Object.keys(changes).length > 0) await updateProduct.mutateAsync(changes);
      // What was sent is what is saved, so nothing counts as changed any more.
      form.reset(values);
      toast.success('Details saved');
    } catch (error) {
      showApiError(error, {
        setError: form.setError,
        fields: isProductInput,
        rename: toInputName,
        conflicts,
      });
    }
  });

  return (
    <section aria-labelledby="details-title">
      <h2 id="details-title" className="mb-4 font-heading text-xl font-semibold">
        Details
      </h2>
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <DetailsFields form={form} savedCategory={product.category} />
          <FormAlert form={form} />
          <SubmitButton
            className="self-start"
            pending={updateProduct.isPending}
            disabled={!isDirty || updateProduct.isPending}
          >
            Save details
          </SubmitButton>
        </FieldGroup>
      </form>
      <LeaveGuard when={isDirty} />
    </section>
  );
}

const STOCK_IS_LEFT =
  'Units must not disappear without a record. Bring its stock to 0 first: open "Change stock" on each variant and say what happened to the units.';

const IN_AN_ORDER =
  'It is in an order that can still be cancelled, and then its units come back. Hide it for now, and delete it after that order is shipped.';

// The API gives no code for the reason, only a sentence.
function deleteProblem(error) {
  if (error.status !== 409) return errorMessage(error);
  return /order/i.test(error.message) ? IN_AN_ORDER : `It has stock now. ${STOCK_IS_LEFT}`;
}

function DeleteDialog({ product, onHide, onDeleted, onClose }) {
  const deleteProduct = useDeleteProduct(product._id);
  const units = totalStock(product);
  const hideInstead = product.isActive && (
    <Button
      onClick={() => {
        onClose();
        onHide();
      }}
    >
      Hide it instead
    </Button>
  );

  if (units > 0) {
    return (
      <ConfirmDialog
        title={`"${product.title}" still has ${unitsLabel(units)}`}
        cancelLabel="Close"
        extraAction={hideInstead}
        onClose={onClose}
      >
        <p>{STOCK_IS_LEFT}</p>
        {product.isActive && <p>If you only want it out of the store, hide it.</p>}
      </ConfirmDialog>
    );
  }

  return (
    <ConfirmDialog
      title={`Delete "${product.title}"?`}
      confirmLabel="Delete product"
      destructive
      onConfirm={async () => {
        await deleteProduct.mutateAsync();
        onDeleted();
      }}
      onClose={onClose}
      describeError={deleteProblem}
    >
      <p>
        The product and its variants are deleted for good. Carts that have it will show it as no
        longer sold. To take it out of the store for a while, hide it instead.
      </p>
    </ConfirmDialog>
  );
}

function ProductEditor({ product }) {
  const { _id, title, slug, isActive } = product;
  const updateProduct = useUpdateProduct(_id);
  const [deleting, setDeleting] = useState(false);
  const [isDeleted, setIsDeleted] = useState(false);
  const status = storeStatus(product);

  const toggle = () =>
    updateProduct.mutate(
      { isActive: !isActive },
      {
        onSuccess: () => toast.success(isActive ? `${title} is hidden` : `${title} is not hidden`),
        onError: (error) => toast.error(errorMessage(error)),
      },
    );
  const ToggleIcon = isActive ? EyeOffIcon : EyeIcon;

  if (isDeleted) return <Navigate to="/dashboard/products" replace />;

  return (
    <>
      <PageHeader
        title={title}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={toggle} disabled={updateProduct.isPending}>
              {updateProduct.isPending ? <Spinner /> : <ToggleIcon />}
              {isActive ? 'Hide product' : 'Show product'}
            </Button>
            <Button variant="destructive" onClick={() => setDeleting(true)}>
              <Trash2Icon /> Delete
            </Button>
          </div>
        }
      />
      <div className="mb-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border bg-card px-5 py-4 text-sm">
        <StatusBadge status={status} />
        <p role="status">{status.text}</p>
        <p className="w-full [overflow-wrap:anywhere] text-muted-foreground">
          {`Its page in the store: ${window.location.origin}/products/${slug}`}
        </p>
      </div>
      <div className="space-y-12">
        <VariantsSection product={product} />
        <DetailsForm product={product} />
      </div>
      {deleting && (
        <DeleteDialog
          product={product}
          onHide={toggle}
          onDeleted={() => {
            toast.success(`${title} was deleted`);
            setIsDeleted(true);
          }}
          onClose={() => setDeleting(false)}
        />
      )}
    </>
  );
}

function EditorSkeleton() {
  return (
    <div role="status" aria-label="Loading product" className="space-y-6">
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-20 rounded-xl" />
      <Skeleton className="h-72 rounded-xl" />
    </div>
  );
}

export default function EditProductPage() {
  const { id } = useParams();
  const { data: product, error, refetch } = useStaffProduct(id);

  let content = <EditorSkeleton />;
  // 400 is an id that no product can have: a link that was cut or mistyped.
  if (error?.status === 404 || error?.status === 400) {
    content = (
      <EmptyState
        icon={PackageXIcon}
        title="There is no such product"
        action={
          <Button asChild>
            <Link to="/dashboard/products">See all products</Link>
          </Button>
        }
      >
        <title>Product not found | Dukkan</title>
        It was deleted, or the link has a typo.
      </EmptyState>
    );
  } else if (product) {
    content = <ProductEditor key={product._id} product={product} />;
  } else if (error) {
    content = <ErrorState error={error} onRetry={refetch} />;
  }

  return (
    <div className="max-w-3xl">
      <Button asChild variant="link" className="mb-2 h-auto p-0">
        <Link to="/dashboard/products">
          <ArrowLeftIcon /> All products
        </Link>
      </Button>
      {content}
    </div>
  );
}
