import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheckIcon } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { FormAlert, SubmitButton, TextField } from '@/components/shared/form';
import { EmptyState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { showApiError } from '@/lib/form-errors';
import { DemoResetLink } from '@/mocks/demo-ui';
import { useForgotPassword } from './api';
import { AuthHeading } from './auth-heading';
import { forgotPasswordSchema } from './schemas';

export default function ForgotPasswordPage() {
  const forgotPassword = useForgotPassword();
  const form = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = form.handleSubmit((values) =>
    forgotPassword
      .mutateAsync(values)
      .catch((error) => showApiError(error, { setError: form.setError, fields: ['email'] })),
  );

  if (forgotPassword.isSuccess) {
    return (
      <>
        <AuthHeading title="Check your email">
          The link works once, and only for a few minutes.
        </AuthHeading>
        <EmptyState
          icon={MailCheckIcon}
          title={forgotPassword.variables.email}
          action={
            <Button variant="outline" onClick={() => forgotPassword.reset()}>
              Use another email
            </Button>
          }
        >
          If this email has an account, we sent it a link to choose a new password. It can land in
          the spam folder.
        </EmptyState>
        {import.meta.env.DEV && <DemoResetLink />}
      </>
    );
  }

  return (
    <>
      <AuthHeading title="Forgot your password?">
        Enter your email and we will send you a link to choose a new one.
      </AuthHeading>
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <FormAlert form={form} />
          <TextField form={form} name="email" label="Email" type="email" autoComplete="email" />
          <SubmitButton size="lg" pending={forgotPassword.isPending}>
            Send the link
          </SubmitButton>
          <Link
            to="/login"
            className="self-start py-1 text-sm font-medium text-primary underline underline-offset-4"
          >
            Back to log in
          </Link>
        </FieldGroup>
      </form>
    </>
  );
}
