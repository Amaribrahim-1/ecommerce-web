import { z } from 'zod';
import { parsePounds } from './format';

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

// The name of a category, a product or a shipping zone.
export const titleText = (label, max) =>
  z
    .string()
    .trim()
    .min(2, { error: `${label} must be at least 2 characters long` })
    .max(max, { error: `${label} must be at most ${max} characters long` })
    .regex(/[\p{L}\p{N}]/u, { error: `${label} must contain at least one letter or digit` });

// Pounds as typed, whole piasters out.
export const poundsText = (label, { min = 1 } = {}) =>
  z
    .string()
    .trim()
    .min(1, { error: `${label} is required` })
    .transform((text, ctx) => {
      const piasters = parsePounds(text);
      if (piasters !== null && piasters >= min) return piasters;
      ctx.addIssue({
        code: 'custom',
        message:
          piasters === null
            ? `Write the ${label.toLowerCase()} in pounds, like 250 or 250.50`
            : `${label} must be greater than 0`,
      });
      return z.NEVER;
    });

// A count of units as typed. `optional`: nothing typed means 0.
export const unitsText = (label, { optional = false } = {}) =>
  z
    .string()
    .trim()
    .regex(optional ? /^\d{0,6}$/ : /^(?=.*[1-9])\d{1,6}$/, {
      error: `${label} must be a whole number${optional ? '' : ', at least 1'}`,
    })
    .transform(Number);
