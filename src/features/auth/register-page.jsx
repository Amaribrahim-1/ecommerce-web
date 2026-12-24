import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router';
import { toast } from 'sonner';
import { FormAlert, PasswordField, SubmitButton, TextField } from '@/components/shared/form';
import { FieldGroup } from '@/components/ui/field';
import { showApiError } from '@/lib/form-errors';
import { useRegister } from './api';
import { AuthHeading } from './auth-heading';
import { registerSchema } from './schemas';

const defaultValues = { name: '', email: '', phone: '', password: '', passwordConfirmation: '' };

export default function RegisterPage() {
  const { state } = useLocation();
  const register = useRegister();
  const form = useForm({ resolver: zodResolver(registerSchema), defaultValues });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const { user } = await register.mutateAsync(values);
      toast.success(`Welcome, ${user.name}. Your account is ready.`);
    } catch (error) {
      if (error.status === 409) {
        const message = 'This email already has an account. Log in instead, or use another email.';
        form.setError('email', { type: 'server', message }, { shouldFocus: true });
      } else {
        showApiError(error, { setError: form.setError, fields: Object.keys(defaultValues) });
      }
    }
  });

  return (
    <>
      <AuthHeading title="Create an account">
        Already have one?{' '}
        <Link
          to="/login"
          state={state}
          className="font-medium text-primary underline underline-offset-4"
        >
          Log in
        </Link>
      </AuthHeading>
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <FormAlert form={form} />
          <TextField form={form} name="name" label="Full name" autoComplete="name" />
          <TextField form={form} name="email" label="Email" type="email" autoComplete="email" />
          <TextField
            form={form}
            name="phone"
            label="Mobile number"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            hint="11 digits, like 01012345678. The courier calls this number."
          />
          <PasswordField
            form={form}
            name="password"
            label="Password"
            autoComplete="new-password"
            hint="At least 8 characters."
          />
          <PasswordField
            form={form}
            name="passwordConfirmation"
            label="Password again"
            autoComplete="new-password"
          />
          <SubmitButton size="lg" pending={register.isPending}>
            Create account
          </SubmitButton>
        </FieldGroup>
      </form>
    </>
  );
}
