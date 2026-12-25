import { z } from 'zod';
import { optionalText, poundsText, requiredText, titleText, unitsText } from '@/lib/validation';

// The limits come from the backend's product.constants.js and
// variant.constants.js. A form keeps every value as text; the output has whole
// piasters and whole units.
export const MAX_IMAGES = 10;
export const MAX_ATTRIBUTES = 20;
export const MAX_VARIANTS = 50;
export const MAX_NOTE = 500;

const detailsFields = {
  title: titleText('Title', 100),
  description: optionalText('Description', 2000),
  categoryId: z.string().min(1, { error: 'Choose a category' }),
  images: z
    .array(
      z.object({
        url: z
          .string()
          .trim()
          .min(1, { error: 'Paste a link, or remove this photo' })
          .max(2048, { error: 'The link must be at most 2048 characters long' })
          .pipe(z.httpUrl({ error: 'This must be a full link that starts with https://' })),
      }),
    )
    .max(MAX_IMAGES),
  attributes: z
    .array(z.object({ name: requiredText('Name', 50), value: requiredText('Value', 100) }))
    .max(MAX_ATTRIBUTES),
};

export const variantChangesSchema = z.object({
  color: optionalText('Color', 30).toLowerCase(),
  size: optionalText('Size', 20).toLowerCase(),
  price: poundsText('Price'),
});

export const newVariantSchema = z.object({
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .min(1, { error: 'SKU is required' })
    .max(40, { error: 'SKU must be at most 40 characters long' })
    .regex(/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/, {
      error: 'Use English letters and digits joined by hyphens, like SNK-42-BLK',
    }),
  ...variantChangesSchema.shape,
  stock: unitsText('First stock', { optional: true }),
});

export const productDetailsSchema = z.object(detailsFields);

// The same SKU, or the same color and size, twice in one product.
function checkRepeats({ value: variants, issues }) {
  const skus = new Set();
  const pairs = new Set();
  variants.forEach(({ sku, color, size }, index) => {
    const repeated = (field, message) =>
      issues.push({ code: 'custom', input: variants, path: [index, field], message });
    const pair = JSON.stringify([color, size]);
    if (skus.has(sku)) repeated('sku', 'Another variant above has this SKU');
    if (pairs.has(pair)) repeated('size', 'Another variant above has this color and size');
    skus.add(sku);
    pairs.add(pair);
  });
}

export const newProductSchema = z.object({
  ...detailsFields,
  variants: z.array(newVariantSchema).min(1).max(MAX_VARIANTS).check(checkRepeats),
});

export const stockSchema = z.object({
  reason: z.string(),
  direction: z.enum(['in', 'out']),
  units: unitsText('Units'),
  note: optionalText('Note', MAX_NOTE),
});
