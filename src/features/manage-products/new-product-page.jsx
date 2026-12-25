import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeftIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { Link, Navigate } from 'react-router';
import { toast } from 'sonner';
import { FormAlert, SubmitButton } from '@/components/shared/form';
import { LeaveGuard } from '@/components/shared/leave-guard';
import { PageHeader } from '@/components/shared/page';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { showApiError } from '@/lib/form-errors';
import { useCreateProduct } from './api';
import { DetailsFields } from './details-fields';
import { emptyProduct, emptyVariant, isProductInput, toInputName } from './requests';
import { MAX_VARIANTS, newProductSchema } from './schemas';
import { NewVariantFields } from './variant-fields';

const conflictsFor = (variantCount) => [
  [/title/i, 'title', 'Another product has almost the same title. Change this one a little.'],
  [/category/i, 'categoryId', 'This category was just hidden or deleted. Choose another one.'],
  // The API does not say which SKU it is, so only a single one can be marked.
  variantCount === 1
    ? [/sku/i, 'variants.0.sku', 'Another product already uses this SKU. Choose a different one.']
    : [
        /sku/i,
        'root',
        'One of these SKUs already belongs to another product. Nothing was saved. Change it and try again.',
      ],
];

function VariantsField({ form }) {
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'variants' });

  // The next size of the same color usually costs the same.
  const addVariant = () => {
    const { color, price } = form.getValues('variants').at(-1);
    append({ ...emptyVariant, color, price }, { focusName: `variants.${fields.length}.sku` });
  };

  return (
    <div className="space-y-4">
      {fields.map(({ id }, index) => (
        <fieldset key={id} className="rounded-xl border bg-card p-5">
          <legend className="sr-only">{`Variant ${index + 1}`}</legend>
          <div className="mb-3 flex min-h-9 items-center justify-between">
            <p className="font-medium" aria-hidden="true">{`Variant ${index + 1}`}</p>
            {fields.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => remove(index)}
                aria-label={`Remove variant ${index + 1}`}
              >
                <Trash2Icon /> Remove
              </Button>
            )}
          </div>
          <NewVariantFields form={form} prefix={`variants.${index}.`} />
        </fieldset>
      ))}
      {fields.length < MAX_VARIANTS && (
        <Button type="button" variant="outline" onClick={addVariant}>
          <PlusIcon /> Add another size or color
        </Button>
      )}
    </div>
  );
}

export default function NewProductPage() {
  const createProduct = useCreateProduct();
  const [savedId, setSavedId] = useState(null);
  const form = useForm({ resolver: zodResolver(newProductSchema), defaultValues: emptyProduct });
  const { isDirty } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const { product, withoutStock } = await createProduct.mutateAsync(values);
      if (withoutStock.length > 0) {
        toast.warning(`${product.title} was added, but some stock was not saved`, {
          description: `Set the first stock again for ${withoutStock.join(', ')}.`,
          duration: 12_000,
        });
      } else {
        toast.success(`${product.title} was added`);
      }
      setSavedId(product._id);
    } catch (error) {
      showApiError(error, {
        setError: form.setError,
        fields: isProductInput,
        rename: toInputName,
        conflicts: conflictsFor(values.variants.length),
      });
      // The alert is at the top of a long form, away from the button.
      if (form.getFieldState('root').error) window.scrollTo({ top: 0 });
    }
  });

  if (savedId) return <Navigate to={`/dashboard/products/${savedId}`} replace />;

  return (
    <div className="max-w-3xl">
      <Button asChild variant="link" className="mb-2 h-auto p-0">
        <Link to="/dashboard/products">
          <ArrowLeftIcon /> All products
        </Link>
      </Button>
      <PageHeader title="Add a product">
        Customers see it as soon as you add it, if its category is not hidden.
      </PageHeader>
      <form onSubmit={onSubmit} noValidate className="space-y-10">
        <div className="space-y-5">
          <FormAlert form={form} />
          <FieldGroup>
            <DetailsFields form={form} />
          </FieldGroup>
        </div>
        <section aria-labelledby="variants-title">
          <h2 id="variants-title" className="font-heading text-xl font-semibold">
            Variants
          </h2>
          <p className="mb-4 max-w-prose text-sm text-muted-foreground">
            One for each size and color you sell, with its own price and stock. A product with no
            sizes or colors has a single variant: leave both empty.
          </p>
          <VariantsField form={form} />
        </section>
        <div className="flex flex-wrap gap-2 border-t pt-6">
          <SubmitButton size="lg" pending={createProduct.isPending}>
            Add product
          </SubmitButton>
          <Button asChild variant="outline" size="lg">
            <Link to="/dashboard/products">Cancel</Link>
          </Button>
        </div>
      </form>
      <LeaveGuard when={isDirty} />
    </div>
  );
}
