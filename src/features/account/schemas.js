import { z } from 'zod';
import { GOVERNORATES } from '@/lib/governorates';
import { nameSchema, optionalText, phoneSchema, requiredText } from '@/lib/validation';

export const profileSchema = z.object({ name: nameSchema, phone: phoneSchema });

export const addressFields = {
  label: z
    .string()
    .trim()
    .min(1, { error: 'Give this address a name' })
    .max(30, { error: 'The name must be at most 30 characters long' }),
  recipientName: z
    .string()
    .trim()
    .min(2, { error: 'Recipient name must be at least 2 characters long' })
    .max(50, { error: 'Recipient name must be at most 50 characters long' }),
  phone: phoneSchema,
  governorate: z.enum(Object.keys(GOVERNORATES), { error: 'Choose a governorate' }),
  city: requiredText('City', 50),
  street: requiredText('Street', 100),
  building: requiredText('Building', 20),
  apartment: optionalText('Apartment', 50),
  notes: optionalText('Notes', 200),
};

export const addressSchema = z.object(addressFields);

export const MAX_ADDRESSES = 10;
