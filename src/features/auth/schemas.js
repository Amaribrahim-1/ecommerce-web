import { z } from 'zod';
import { emailSchema, nameSchema, passwordSchema, phoneSchema } from '@/lib/validation';

export const registerSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    phone: phoneSchema,
    password: passwordSchema,
    passwordConfirmation: z.string().min(1, { error: 'Type the password again' }),
  })
  .refine((data) => data.password === data.passwordConfirmation, {
    error: 'Passwords do not match',
    path: ['passwordConfirmation'],
  });

// No password policy here: an older, shorter password must still work.
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: 'Password is required' }),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

const newPasswordFields = {
  newPassword: passwordSchema,
  newPasswordConfirmation: z.string().min(1, { error: 'Type the new password again' }),
};

const passwordsMatch = [
  (data) => data.newPassword === data.newPasswordConfirmation,
  { error: 'Passwords do not match', path: ['newPasswordConfirmation'] },
];

export const resetPasswordSchema = z.object(newPasswordFields).refine(...passwordsMatch);

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, { error: 'Current password is required' }),
    ...newPasswordFields,
  })
  .refine(...passwordsMatch)
  .refine((data) => data.newPassword !== data.currentPassword, {
    error: 'New password must be different from the current password',
    path: ['newPassword'],
  });
