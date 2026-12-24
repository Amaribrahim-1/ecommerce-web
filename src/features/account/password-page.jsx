import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { FormAlert, PasswordField, SubmitButton } from '@/components/shared/form';
import { PageHeader } from '@/components/shared/page';
import { FieldGroup } from '@/components/ui/field';
import { useAuth, useChangePassword } from '@/features/auth/api';
import { changePasswordSchema } from '@/features/auth/schemas';
import { showApiError } from '@/lib/form-errors';

const defaultValues = { currentPassword: '', newPassword: '', newPasswordConfirmation: '' };

export default function PasswordPage() {
  const { user } = useAuth();
  const changePassword = useChangePassword();
  const form = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues,
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await changePassword.mutateAsync(values);
      form.reset();
      toast.success('Password changed. Your other devices were logged out.');
    } catch (error) {
      showApiError(error, { setError: form.setError, fields: Object.keys(defaultValues) });
    }
  });

  return (
    <>
      <PageHeader title="Change password">
        You stay logged in here. Every other device is logged out.
      </PageHeader>
      <form onSubmit={onSubmit} noValidate className="max-w-md">
        <FieldGroup>
          <FormAlert form={form} />
          {/* Tells password managers which account the new password is for. */}
          <input type="text" autoComplete="username" value={user.email} readOnly hidden />
          <PasswordField
            form={form}
            name="currentPassword"
            label="Current password"
            autoComplete="current-password"
          />
          <PasswordField
            form={form}
            name="newPassword"
            label="New password"
            autoComplete="new-password"
            hint="At least 8 characters."
          />
          <PasswordField
            form={form}
            name="newPasswordConfirmation"
            label="New password again"
            autoComplete="new-password"
          />
          <SubmitButton className="self-start" pending={changePassword.isPending}>
            Change password
          </SubmitButton>
        </FieldGroup>
      </form>
    </>
  );
}
