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
import { useCategories } from '@/features/catalog/api';
import { errorMessage } from '@/lib/api-error';
import { useCategoryFacts, useDeleteCategory, useSaveCategory } from './api';
import { CategoryForm } from './category-form';

const productsLabel = (count) => `${count} ${count === 1 ? 'product' : 'products'}`;
const productsOf = ({ _id }) => `/dashboard/products?category=${_id}`;

function CategoryRow({ category, count, children }) {
  const { name, description, slug } = category;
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
            {count === undefined ? 'See products' : productsLabel(count)}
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

function HideDialog({ category, count, onDelete, onClose }) {
  const saveCategory = useSaveCategory();
  const title = `Hide "${category.name}"?`;

  // Nothing would point to it any more, so nobody could ever show it again.
  if (count === 0) {
    return (
      <ConfirmDialog
        title={`"${category.name}" has no products to hide`}
        cancelLabel="Close"
        extraAction={
          <Button variant="destructive" onClick={onDelete}>
            Delete it instead
          </Button>
        }
        onClose={onClose}
      >
        <p>
          The dashboard finds hidden categories through their products, so an empty one would be
          lost. Add a product first, or delete the category and make it again later.
        </p>
      </ConfirmDialog>
    );
  }

  return (
    <ConfirmDialog
      title={title}
      confirmLabel="Hide category"
      onConfirm={async () => {
        await saveCategory.mutateAsync({ id: category._id, values: { isActive: false } });
        toast.success(`${category.name} is hidden`);
      }}
      onClose={onClose}
    >
      <p>
        {count === undefined
          ? 'Customers will not see it or any of its products.'
          : `Customers will not see it, or the ${productsLabel(count)} in it.`}{' '}
        Nothing is deleted, and you can show it again from this page.
      </p>
    </ConfirmDialog>
  );
}

function DeleteDialog({ category, count, onHide, onClose }) {
  const deleteCategory = useDeleteCategory();

  if (count > 0) {
    return (
      <ConfirmDialog
        title={`"${category.name}" cannot be deleted yet`}
        cancelLabel="Close"
        extraAction={
          <>
            <Button asChild variant="outline">
              <Link to={productsOf(category)}>See its products</Link>
            </Button>
            {onHide && <Button onClick={onHide}>Hide it instead</Button>}
          </>
        }
        onClose={onClose}
      >
        <p>
          {`It still has ${productsLabel(count)}. Move them to another category or delete them first.`}
          {onHide && ' If you only want it out of the store, hide it.'}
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
  // Five minutes old is fine for a menu, not for the page that edits it.
  const { data: categories, error, refetch } = useCategories({ staleTime: 0 });
  const { facts, error: factsError, refetch: refetchFacts } = useCategoryFacts();
  // null, or { type: 'add' | 'edit' | 'hide' | 'delete', category }
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  const open = (type, category) => () => setDialog({ type, category });

  const countOf = ({ _id }) => facts?.countOf(_id);
  const addButton = (
    <Button onClick={open('add')}>
      <PlusIcon /> Add category
    </Button>
  );
  const editButtons = (category) => (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={open('edit', category)}
        aria-label={`Edit ${category.name}`}
      >
        <PencilIcon /> Edit
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={open('hide', category)}
        disabled={!facts}
        aria-label={`Hide ${category.name}`}
      >
        <EyeOffIcon /> Hide
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={open('delete', category)}
        aria-label={`Delete ${category.name}`}
      >
        <Trash2Icon /> Delete
      </Button>
    </>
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
      {categories?.length > 0 && (
        <section aria-labelledby="shown-title">
          <h2 id="shown-title" className="sr-only">
            In the store
          </h2>
          <Rows>
            {categories.map((category) => (
              <CategoryRow key={category._id} category={category} count={countOf(category)}>
                {editButtons(category)}
              </CategoryRow>
            ))}
          </Rows>
        </section>
      )}

      {facts?.hidden.length > 0 && (
        <section aria-labelledby="hidden-title" className="mt-10">
          <h2 id="hidden-title" className="font-heading text-lg font-semibold">
            Hidden from the store
          </h2>
          <p className="mb-3 text-sm text-muted-foreground">
            Customers do not see these, or the products in them.
          </p>
          <Rows>
            {facts.hidden.map((category) => (
              <CategoryRow key={category._id} category={category} count={countOf(category)}>
                <ShowButton category={category} />
              </CategoryRow>
            ))}
          </Rows>
        </section>
      )}
      {!facts && factsError && (
        <p role="alert" className="mt-6 text-sm text-muted-foreground">
          The number of products and the hidden categories did not load.{' '}
          <Button variant="link" className="h-auto p-0" onClick={() => refetchFacts()}>
            Try again
          </Button>
        </p>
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
      {dialog?.type === 'hide' && (
        <HideDialog
          category={dialog.category}
          count={countOf(dialog.category)}
          onDelete={open('delete', dialog.category)}
          onClose={close}
        />
      )}
      {dialog?.type === 'delete' && (
        <DeleteDialog
          category={dialog.category}
          count={countOf(dialog.category)}
          onHide={open('hide', dialog.category)}
          onClose={close}
        />
      )}
    </>
  );
}
