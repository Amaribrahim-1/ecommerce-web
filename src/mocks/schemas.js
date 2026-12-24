import { z } from 'zod';
import { addressFields } from '@/features/account/schemas';
import { emailSchema, nameSchema, passwordSchema, phoneSchema } from '@/lib/validation';

// Request bodies as the API sees them (the forms have their own schemas).
const matches = (field, confirmation) => [
  (data) => data[field] === data[confirmation],
  { error: 'Passwords do not match', path: [confirmation] },
];

export const registerRequestSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    phone: phoneSchema,
    password: passwordSchema,
    passwordConfirmation: z.string(),
  })
  .refine(...matches('password', 'passwordConfirmation'));

export const loginRequestSchema = z.object({ email: emailSchema, password: z.string().min(1) });

export const emailRequestSchema = z.object({ email: emailSchema });

export const changePasswordRequestSchema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: passwordSchema,
    newPasswordConfirmation: z.string(),
  })
  .refine(...matches('newPassword', 'newPasswordConfirmation'))
  .refine((data) => data.newPassword !== data.currentPassword, {
    error: 'New password must be different from the current password',
    path: ['newPassword'],
  });

export const resetPasswordRequestSchema = z
  .object({
    resetToken: z.string().regex(/^[0-9a-f]{64}$/, { error: 'Reset token is malformed' }),
    newPassword: passwordSchema,
    newPasswordConfirmation: z.string(),
  })
  .refine(...matches('newPassword', 'newPasswordConfirmation'));

export const profileRequestSchema = z.object({
  name: nameSchema.optional(),
  phone: phoneSchema.optional(),
});

export const createAddressRequestSchema = z.object({
  ...addressFields,
  apartment: addressFields.apartment.optional(),
  notes: addressFields.notes.optional(),
});

export const updateAddressRequestSchema = z.object({
  ...z.object(addressFields).partial().shape,
  apartment: addressFields.apartment.min(1).nullable().optional(),
  notes: addressFields.notes.min(1).nullable().optional(),
  isDefault: z.literal(true).optional(),
});
