import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DialogActions } from '@/components/shared/dialogs';
import { FormAlert, TextareaField, TextField } from '@/components/shared/form';
import { FieldGroup } from '@/components/ui/field';
import { showApiError } from '@/lib/form-errors';
import { optionalText, titleText } from '@/lib/validation';
import { useSaveCategory } from './api';

const schema = z.object({
  name: titleText('Name', 50),
  description: optionalText('Description', 500),
});

const conflicts = [
  [
    /\bslug\b/i,
    'name',
    'Another category has almost the same name, so both would get the same link. Change this one.',
  ],
  [
    /\bname\b/i,
    'name',
    'There is already a category with this name. If you do not see it in the list, it is hidden.',
  ],
];

export function CategoryForm({ category, onSaved, onCancel }) {
  const saveCategory = useSaveCategory();
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: category?.name ?? '', description: category?.description ?? '' },
  });

  const onSubmit = form.handleSubmit(async ({ name, description }) => {
    // When editing, null is what removes a saved description.
    const values = { name, description: category ? description || null : description };
    try {
      await saveCategory.mutateAsync({ id: category?._id, values });
      onSaved(name);
    } catch (error) {
      showApiError(error, {
        setError: form.setError,
        fields: Object.keys(schema.shape),
        conflicts,
      });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <FieldGroup>
        <FormAlert form={form} />
        <TextField form={form} name="name" label="Name" autoComplete="off" />
        <TextareaField
          form={form}
          name="description"
          label="Description"
          optional
          rows={3}
          hint="One sentence. Customers see it above the products."
        />
        <DialogActions
          pending={saveCategory.isPending}
          submitLabel={category ? 'Save changes' : 'Add category'}
          onCancel={onCancel}
        />
      </FieldGroup>
    </form>
  );
}
