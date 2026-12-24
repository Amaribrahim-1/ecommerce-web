import { zodResolver } from '@hookform/resolvers/zod';
import { InfoIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router';
import { FormAlert, PasswordField, SubmitButton, TextField } from '@/components/shared/form';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { FieldGroup } from '@/components/ui/field';
import { showApiError } from '@/lib/form-errors';
import { clearSessionEnding, getSessionEnding } from '@/lib/session';
import { useLogin } from './api';
import { AuthHeading } from './auth-heading';
import { loginSchema } from './schemas';

export default function LoginPage() {
  const { state } = useLocation();
  // Read once: why the user is here again, if their session was ended for them.
  const [notice] = useState(() => {
    const ending = getSessionEnding();
    if (ending?.type === 'expired') return ending.message || 'Your session has ended.';
    return state?.notice ?? null;
  });
  useEffect(clearSessionEnding, []);

  const login = useLogin();
  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  // GuestOnly moves the user on once the session exists.
  const onSubmit = form.handleSubmit((values) =>
    login.mutateAsync(values).catch((error) => {
      form.resetField('password');
      showApiError(error, { setError: form.setError, fields: ['email', 'password'] });
    }),
  );

  return (
    <>
      <AuthHeading title="Log in">
        New here?{' '}
        <Link
          to="/register"
          state={state}
          className="font-medium text-primary underline underline-offset-4"
        >
          Create an account
        </Link>
      </AuthHeading>
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          {notice && !form.formState.errors.root && (
            <Alert role="status">
              <InfoIcon />
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          )}
          <FormAlert form={form} />
          <TextField form={form} name="email" label="Email" type="email" autoComplete="email" />
          <div>
            <PasswordField
              form={form}
              name="password"
              label="Password"
              autoComplete="current-password"
            />
            <Link
              to="/forgot-password"
              className="mt-2 inline-block py-1 text-sm font-medium text-primary underline underline-offset-4"
            >
              Forgot your password?
            </Link>
          </div>
          <SubmitButton size="lg" pending={login.isPending}>
            Log in
          </SubmitButton>
        </FieldGroup>
      </form>
    </>
  );
}
