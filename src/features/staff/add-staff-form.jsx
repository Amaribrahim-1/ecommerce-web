import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DialogActions } from '@/components/shared/dialogs';
import { FormAlert, PasswordField, SelectField, TextField } from '@/components/shared/form';
import { FieldGroup } from '@/components/ui/field';
import { NativeSelectOption } from '@/components/ui/native-select';
import { showApiError } from '@/lib/form-errors';
import { ROLE_LABELS, ROLES } from '@/lib/roles';
import { emailSchema, nameSchema, passwordSchema, phoneSchema } from '@/lib/validation';
import { ROLE_TEXTS, useAddStaff } from './api';

const schema = z.object({
  name: nameSchema,
  email: emailSchema,
  phone: phoneSchema,
  role: z.enum([ROLES.CATALOG_MANAGER, ROLES.ORDER_OPERATOR, ROLES.ADMIN], {
    error: 'Choose a role',
  }),
  password: passwordSchema,
});

export function AddStaffForm({ onSaved, onCancel }) {
  const addStaff = useAddStaff();
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', phone: '', role: '', password: '' },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const { user } = await addStaff.mutateAsync(values);
      onSaved(user);
    } catch (error) {
      showApiError(error, {
        setError: form.setError,
        fields: Object.keys(schema.shape),
        conflicts: [
          [
            /email/i,
            'email',
            'This email already has an account. Close this window, find the account, and change its role.',
          ],
        ],
      });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <FieldGroup>
        <FormAlert form={form} />
        <TextField form={form} name="name" label="Full name" autoComplete="off" />
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
          <TextField form={form} name="email" label="Email" type="email" autoComplete="off" />
          <TextField
            form={form}
            name="phone"
            label="Mobile number"
            type="tel"
            inputMode="numeric"
            autoComplete="off"
          />
        </div>
        <SelectField form={form} name="role" label="Role">
          <NativeSelectOption value="" disabled>
            Choose one
          </NativeSelectOption>
          {schema.shape.role.options.map((role) => (
            <NativeSelectOption key={role} value={role}>
              {`${ROLE_LABELS[role]}: ${ROLE_TEXTS[role]}`}
            </NativeSelectOption>
          ))}
        </SelectField>
        <PasswordField
          form={form}
          name="password"
          label="First password"
          autoComplete="new-password"
          hint="At least 8 characters. We do not email it: give it to them yourself, and ask them to change it."
        />
        <DialogActions
          pending={addStaff.isPending}
          submitLabel="Add staff member"
          onCancel={onCancel}
        />
      </FieldGroup>
    </form>
  );
}
