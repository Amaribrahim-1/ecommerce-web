import { EyeIcon, EyeOffIcon, PencilIcon, PlusIcon, TagsIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { ConfirmDialog, FormDialog } from '@/components/shared/dialogs';
import { PageHeader } from '@/components/shared/page';
import { RowActions, Rows, RowsSkeleton } from '@/components/shared/rows';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { errorMessage } from '@/lib/api-error';
import { useDeleteCategory, useSaveCategory, useStaffCategories } from './api';
import { CategoryForm } from './category-form';

const productsLabel = (count) => `${count} ${count === 1 ? 'product' : 'products'}`;
const productsOf = ({ _id }) => `/dashboard/products?category=${_id}`;

function CategoryRow({ category, children }) {
  const { name, description, slug, productCount } = category;
  return (
    <li className="flex flex-col gap-3 p-5 md:flex-row md:items-center md:justify-between md:gap-6">
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <h3 className="font-medium">{name}</h3>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
        <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-muted-foreground">
          <Link
            to={productsOf(category)}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            {productsLabel(productCount)}
            <span className="sr-only">{` in ${name}`}</span>
          </Link>
          <span>{`Link name: ${slug}`}</span>
        </p>
      </div>
      <RowActions className="shrink-0 md:ml-0">{children}</RowActions>
    </li>
  );
}

function ShowButton({ category }) {
  const saveCategory = useSaveCategory();
  const show = () =>
    saveCategory.mutate(
      { id: category._id, values: { isActive: true } },
      {
        onSuccess: () => toast.success(`${category.name} is in the store again`),
        onError: (error) => toast.error(errorMessage(error)),
      },
    );
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={show}
      disabled={saveCategory.isPending}
      aria-label={`Show ${category.name}`}
    >
      {saveCategory.isPending ? <Spinner /> : <EyeIcon />} Show
    </Button>
  );
}

function HideDialog({ category, onClose }) {
  const saveCategory = useSaveCategory();
  const { _id, name, productCount } = category;

  return (
    <ConfirmDialog
      title={`Hide "${name}"?`}
      confirmLabel="Hide category"
      onConfirm={async () => {
        await saveCategory.mutateAsync({ id: _id, values: { isActive: false } });
        toast.success(`${name} is hidden`);
      }}
      onClose={onClose}
    >
      <p>
        {productCount === 0
          ? 'Customers will not see it.'
          : `Customers will not see it, or the ${productsLabel(productCount)} in it.`}{' '}
        Nothing is deleted, and you can show it again from this page.
      </p>
    </ConfirmDialog>
  );
}

function DeleteDialog({ category, onHide, onClose }) {
  const deleteCategory = useDeleteCategory();
  const { productCount } = category;
  const canHide = category.isActive;

  if (productCount > 0) {
    return (
      <ConfirmDialog
        title={`"${category.name}" cannot be deleted yet`}
        cancelLabel="Close"
        extraAction={
          <>
            <Button asChild variant="outline">
              <Link to={productsOf(category)}>See its products</Link>
            </Button>
            {canHide && <Button onClick={onHide}>Hide it instead</Button>}
          </>
        }
        onClose={onClose}
      >
        <p>
          {`It still has ${productsLabel(productCount)}. Move them to another category or delete them first.`}
          {canHide && ' If you only want it out of the store, hide it.'}
        </p>
      </ConfirmDialog>
    );
  }

  return (
    <ConfirmDialog
      title={`Delete "${category.name}"?`}
      confirmLabel="Delete category"
      destructive
      onConfirm={async () => {
        await deleteCategory.mutateAsync(category._id);
        toast.success(`${category.name} was deleted`);
      }}
      onClose={onClose}
      describeError={(error) =>
        error.status === 409
          ? 'It has products now. Move them to another category first, or hide this one instead.'
          : errorMessage(error)
      }
    >
      <p>This cannot be undone. Old links to it will stop working.</p>
    </ConfirmDialog>
  );
}

export default function CategoriesPage() {
  const { data: categories, error, refetch } = useStaffCategories();
  // null, or { type: 'add' | 'edit' | 'hide' | 'delete', category }
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  const open = (type, category) => () => setDialog({ type, category });
  // As it is now: the list is read again after a refusal, with new counts.
  const chosen = categories?.find(({ _id }) => _id === dialog?.category?._id) ?? dialog?.category;

  const shown = categories?.filter(({ isActive }) => isActive) ?? [];
  const hidden = categories?.filter(({ isActive }) => !isActive) ?? [];
  const addButton = (
    <Button onClick={open('add')}>
      <PlusIcon /> Add category
    </Button>
  );
  const row = (category) => (
    <CategoryRow key={category._id} category={category}>
      <Button
        variant="ghost"
        size="sm"
        onClick={open('edit', category)}
        aria-label={`Edit ${category.name}`}
      >
        <PencilIcon /> Edit
      </Button>
      {category.isActive ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={open('hide', category)}
          aria-label={`Hide ${category.name}`}
        >
          <EyeOffIcon /> Hide
        </Button>
      ) : (
        <ShowButton category={category} />
      )}
      <Button
        variant="ghost"
        size="sm"
        onClick={open('delete', category)}
        aria-label={`Delete ${category.name}`}
      >
        <Trash2Icon /> Delete
      </Button>
    </CategoryRow>
  );

  return (
    <>
      <PageHeader title="Categories" action={categories?.length > 0 && addButton}>
        The sections of the store. Every product is in one of them.
      </PageHeader>

      {!categories && !error && <RowsSkeleton label="Loading categories" className="h-24" />}
      {!categories && error && <ErrorState error={error} onRetry={refetch} />}
      {categories?.length === 0 && (
        <EmptyState icon={TagsIcon} title="No categories in the store" action={addButton}>
          Add the first one. A product needs a category before it can be sold.
        </EmptyState>
      )}
      {shown.length > 0 && (
        <section aria-labelledby="shown-title">
          <h2 id="shown-title" className="sr-only">
            In the store
          </h2>
          <Rows>{shown.map(row)}</Rows>
        </section>
      )}

      {hidden.length > 0 && (
        <section aria-labelledby="hidden-title" className="mt-10">
          <h2 id="hidden-title" className="font-heading text-lg font-semibold">
            Hidden from the store
          </h2>
          <p className="mb-3 text-sm text-muted-foreground">
            Customers do not see these, or the products in them.
          </p>
          <Rows>{hidden.map(row)}</Rows>
        </section>
      )}

      {(dialog?.type === 'add' || dialog?.type === 'edit') && (
        <FormDialog
          title={dialog.category ? 'Edit category' : 'Add a category'}
          description={
            dialog.category
              ? 'Its link stays the same when the name changes, so old links keep working.'
              : 'Customers see it as soon as you add it.'
          }
          onClose={close}
        >
          <CategoryForm
            category={dialog.category}
            onCancel={close}
            onSaved={(name) => {
              close();
              toast.success(dialog.category ? `${name} is saved` : `${name} is in the store`);
            }}
          />
        </FormDialog>
      )}
      {dialog?.type === 'hide' && <HideDialog category={chosen} onClose={close} />}
      {dialog?.type === 'delete' && (
        <DeleteDialog category={chosen} onHide={open('hide', chosen)} onClose={close} />
      )}
    </>
  );
}
