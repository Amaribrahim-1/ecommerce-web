import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { FormAlert, SubmitButton, TextField } from '@/components/shared/form';
import { PageHeader } from '@/components/shared/page';
import { FieldGroup } from '@/components/ui/field';
import { useAuth, useUpdateProfile } from '@/features/auth/api';
import { formatDate } from '@/lib/format';
import { showApiError } from '@/lib/form-errors';
import { profileSchema } from './schemas';

export default function ProfilePage() {
  const { user } = useAuth();
  const updateProfile = useUpdateProfile();
  const form = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user.name, phone: user.phone },
  });
  const { isDirty } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const { user: saved } = await updateProfile.mutateAsync(values);
      form.reset({ name: saved.name, phone: saved.phone });
      toast.success('Profile saved');
    } catch (error) {
      showApiError(error, { setError: form.setError, fields: ['name', 'phone'] });
    }
  });

  return (
    <>
      <PageHeader title="Your profile">{`Account created on ${formatDate(user.createdAt)}.`}</PageHeader>
      <form onSubmit={onSubmit} noValidate className="max-w-md">
        <FieldGroup>
          <FormAlert form={form} />
          <TextField form={form} name="name" label="Full name" autoComplete="name" />
          <TextField
            form={form}
            name="phone"
            label="Mobile number"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
          />
          <div className="text-sm">
            <p className="font-medium">Email</p>
            <p className="mt-1 text-base break-words">{user.email}</p>
            <p className="mt-1 text-muted-foreground">You log in with it. It cannot be changed.</p>
          </div>
          <SubmitButton
            className="self-start"
            pending={updateProfile.isPending}
            disabled={!isDirty || updateProfile.isPending}
          >
            Save profile
          </SubmitButton>
        </FieldGroup>
      </form>
    </>
  );
}
