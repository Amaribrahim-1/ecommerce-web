import { ArrowUpIcon, PlusIcon, XIcon } from 'lucide-react';
import { useFieldArray, useWatch } from 'react-hook-form';
import { SelectField, TextareaField, TextField } from '@/components/shared/form';
import { Button } from '@/components/ui/button';
import { FieldDescription, FieldLegend, FieldSet } from '@/components/ui/field';
import { NativeSelectOption } from '@/components/ui/native-select';
import { useCategories } from '@/features/catalog/api';
import { ProductImage } from '@/features/catalog/product-image';
import { MAX_ATTRIBUTES, MAX_IMAGES } from './schemas';

function PhotosField({ form }) {
  const { fields, append, remove, move } = useFieldArray({ control: form.control, name: 'images' });
  const typed = useWatch({ control: form.control, name: 'images' });

  return (
    <FieldSet>
      <FieldLegend>Photos</FieldLegend>
      <FieldDescription>
        Links to pictures that are already online. The first one is on the product card.
      </FieldDescription>
      {fields.length > 0 && (
        <ol className="space-y-3">
          {fields.map(({ id }, index) => {
            const url = typed?.[index]?.url?.trim() ?? '';
            const name = `photo ${index + 1}`;
            return (
              <li key={id} className="flex items-start gap-2">
                <ProductImage
                  src={/^https?:\/\//.test(url) ? url : ''}
                  alt=""
                  className="mt-6 size-11 shrink-0 rounded-lg"
                />
                <TextField
                  form={form}
                  name={`images.${index}.url`}
                  label={`Photo ${index + 1}`}
                  type="url"
                  inputMode="url"
                  placeholder="https://"
                  autoComplete="off"
                  className="min-w-0 flex-1"
                />
                <div className="mt-6 flex">
                  {index > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => move(index, index - 1)}
                      aria-label={`Move ${name} up`}
                    >
                      <ArrowUpIcon />
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => remove(index)}
                    aria-label={`Remove ${name}`}
                  >
                    <XIcon />
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {fields.length < MAX_IMAGES && (
        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={() => append({ url: '' })}
        >
          <PlusIcon /> Add photo
        </Button>
      )}
    </FieldSet>
  );
}

function AttributesField({ form }) {
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'attributes' });

  return (
    <FieldSet>
      <FieldLegend>Facts</FieldLegend>
      <FieldDescription>
        Short lines on the product page, like Material: Cotton. Size and color do not go here.
      </FieldDescription>
      {fields.length > 0 && (
        <ul className="space-y-3">
          {fields.map(({ id }, index) => (
            <li key={id} className="flex items-start gap-2">
              <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
                <TextField
                  form={form}
                  name={`attributes.${index}.name`}
                  label={`Fact ${index + 1}`}
                  placeholder="Material"
                  autoComplete="off"
                />
                <TextField
                  form={form}
                  name={`attributes.${index}.value`}
                  label="Value"
                  placeholder="Cotton"
                  autoComplete="off"
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="mt-6"
                onClick={() => remove(index)}
                aria-label={`Remove fact ${index + 1}`}
              >
                <XIcon />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {fields.length < MAX_ATTRIBUTES && (
        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={() => append({ name: '', value: '' })}
        >
          <PlusIcon /> Add fact
        </Button>
      )}
    </FieldSet>
  );
}

// What belongs to the product itself. `savedCategory` is the category it is in
// now: it has to stay in the list even when it is hidden.
export function DetailsFields({ form, savedCategory }) {
  const { data: categories, isError } = useCategories({ staleTime: 0 });
  const isMissing =
    savedCategory && categories && !categories.some(({ _id }) => _id === savedCategory._id);

  let categoryHint;
  if (isError) categoryHint = 'The categories did not load. Reload the page.';
  else if (categories?.length === 0) categoryHint = 'There are none yet. Add a category first.';

  return (
    <>
      <TextField form={form} name="title" label="Title" autoComplete="off" />
      <SelectField form={form} name="categoryId" label="Category" hint={categoryHint}>
        <NativeSelectOption value="" disabled>
          {categories || isError ? 'Choose one' : 'Loading'}
        </NativeSelectOption>
        {savedCategory && (isMissing || !categories) && (
          <NativeSelectOption value={savedCategory._id}>
            {savedCategory.isActive ? savedCategory.name : `${savedCategory.name} (hidden)`}
          </NativeSelectOption>
        )}
        {categories?.map(({ _id, name }) => (
          <NativeSelectOption key={_id} value={_id}>
            {name}
          </NativeSelectOption>
        ))}
      </SelectField>
      <TextareaField form={form} name="description" label="Description" optional rows={4} />
      <PhotosField form={form} />
      <AttributesField form={form} />
    </>
  );
}
