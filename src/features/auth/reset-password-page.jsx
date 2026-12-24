import { zodResolver } from '@hookform/resolvers/zod';
import { LinkIcon } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { FormAlert, PasswordField, SubmitButton } from '@/components/shared/form';
import { EmptyState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { showApiError } from '@/lib/form-errors';
import { endSession, getSession } from '@/lib/session';
import { useResetPassword } from './api';
import { AuthHeading } from './auth-heading';
import { resetPasswordSchema } from './schemas';

const fields = ['newPassword', 'newPasswordConfirmation'];

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const resetToken = params.get('token') ?? '';
  const navigate = useNavigate();
  const resetPassword = useResetPassword();
  const [linkRefused, setLinkRefused] = useState(false);
  const form = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: '', newPasswordConfirmation: '' },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await resetPassword.mutateAsync({ resetToken, ...values });
    } catch (error) {
      // A 400 that is not about the passwords is about the link itself.
      const aboutPasswords = error.details?.some((detail) => fields.includes(detail.path));
      if (error.status === 400 && !aboutPasswords) setLinkRefused(true);
      else showApiError(error, { setError: form.setError, fields });
      return;
    }
    // The reset ended every session of the account.
    if (getSession()) endSession();
    navigate('/login', {
      replace: true,
      state: { notice: 'Your password was changed. Log in with the new one.' },
    });
  });

  if (linkRefused || !/^[0-9a-f]{64}$/.test(resetToken)) {
    return (
      <>
        <AuthHeading title="This link does not work">
          Reset links work once, for a few minutes. Asking for a new one cancels the old one.
        </AuthHeading>
        <EmptyState
          icon={LinkIcon}
          title="Get a new link"
          action={
            <Button asChild>
              <Link to="/forgot-password">Send a new link</Link>
            </Button>
          }
        >
          Open the newest email from us, or ask for another link.
        </EmptyState>
      </>
    );
  }

  return (
    <>
      <AuthHeading title="Choose a new password">
        You will be logged out on every device, then log in again with the new password.
      </AuthHeading>
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <FormAlert form={form} />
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
          <SubmitButton size="lg" pending={resetPassword.isPending}>
            Save new password
          </SubmitButton>
        </FieldGroup>
      </form>
    </>
  );
}
