import { z } from 'zod';

// The same rules and messages as the backend (users/user.validation.js), so a
// mistake is caught while typing. The API still has the last word.
export const nameSchema = z
  .string()
  .trim()
  .min(2, { error: 'Name must be at least 2 characters long' })
  .max(50, { error: 'Name must be at most 50 characters long' });

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, { error: 'Email is required' })
  .max(254, { error: 'Email is too long' })
  .pipe(z.email({ error: 'Invalid email address' }));

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^01[0125][0-9]{8}$/, {
    error: 'Phone must be an Egyptian mobile number like 01012345678',
  });

// bcrypt reads only 72 bytes, and an Arabic letter takes two.
export const passwordSchema = z
  .string()
  .min(8, { error: 'Password must be at least 8 characters long' })
  .max(64, { error: 'Password must be at most 64 characters long' })
  .refine((value) => new TextEncoder().encode(value).length <= 72, {
    error: 'Password is too long',
  });

export const requiredText = (label, max) =>
  z
    .string()
    .trim()
    .min(1, { error: `${label} cannot be empty` })
    .max(max, { error: `${label} must be at most ${max} characters long` });

export const optionalText = (label, max) =>
  z
    .string()
    .trim()
    .max(max, { error: `${label} must be at most ${max} characters long` });
