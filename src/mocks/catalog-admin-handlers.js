import { z } from 'zod';
import { titleText } from '@/lib/validation';
import {
  authenticate,
  Failure,
  handle,
  mergePatch,
  newestFirst,
  objectId,
  ok,
  omit,
  pageOf,
  pagination,
  readBody,
  readParams,
  readQuery,
} from './core';
import { recordAudit, slugOf } from './db';
import { newId } from './ids';
import { CANCELLABLE } from './manage-order-handlers';

// Follows the staff side of the backend's catalog module.
const text = (label, max) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .max(max, { error: `${label} must be at most ${max} characters long` });
const optional = (schema) =>
  schema.optional().transform((value) => (value === '' ? undefined : value));
const clearable = (schema) => schema.min(1).nullable().optional();
const isActive = z.boolean({ error: 'isActive must be true or false' }).optional();
const somethingToUpdate = [
  (data) => Object.values(data).some((value) => value !== undefined),
  { error: 'Provide at least one field to update' },
];

const categoryDescription = text('Description', 500);
const createCategorySchema = z.object({
  name: titleText('Name', 50),
  description: optional(categoryDescription),
});
const updateCategorySchema = z
  .object({
    name: titleText('Name', 50).optional(),
    description: clearable(categoryDescription),
    isActive,
  })
  .refine(...somethingToUpdate);

const color = text('Color', 30).toLowerCase();
const size = text('Size', 20).toLowerCase();
const price = z
  .int({ error: 'Price must be a whole number of piasters' })
  .min(1, { error: 'Price must be greater than 0' });
const stock = z
  .never({ error: 'Stock cannot be set here; use an inventory adjustment' })
  .optional();
const createVariantSchema = z.object({
  sku: text('SKU', 40)
    .toUpperCase()
    .regex(/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/, {
      error: 'SKU must be letters and digits joined by hyphens, like SNK-42-BLK',
    }),
  color: optional(color),
  size: optional(size),
  price,
  stock,
});
const updateVariantSchema = z
  .object({
    color: clearable(color),
    size: clearable(size),
    price: price.optional(),
    isActive,
    stock,
    sku: z
      .never({
        error: 'SKU cannot be changed; create a new variant and hide this one instead',
      })
      .optional(),
  })
  .refine(...somethingToUpdate);

const productDescription = text('Description', 2000);
const productFields = {
  title: titleText('Title', 100),
  categoryId: objectId,
  images: z
    .array(z.httpUrl({ error: 'Image URL must be a valid http or https link' }))
    .max(10)
    .optional(),
  attributes: z
    .array(z.object({ name: text('Name', 50).min(1), value: text('Value', 100).min(1) }))
    .max(20)
    .optional(),
};
const createProductSchema = z.object({
  ...productFields,
  description: optional(productDescription),
  variants: z.array(createVariantSchema).min(1).max(50),
});
const updateProductSchema = z
  .object({
    ...z.object(productFields).partial().shape,
    description: clearable(productDescription),
    isActive,
    variants: z
      .never({ error: 'Variants cannot be changed here; use the variant endpoints' })
      .optional(),
  })
  .refine(...somethingToUpdate);
const listProductsSchema = z.object({
  ...pagination,
  q: text('q', 100).min(1, { error: 'q cannot be empty' }).optional(),
  isActive: z
    .enum(['true', 'false'], { error: 'isActive must be true or false' })
    .transform((value) => value === 'true')
    .optional(),
  categoryId: objectId.optional(),
});

const adjustmentSchema = z
  .object({
    change: z
      .int({ error: 'Change must be a whole number of units' })
      .refine((value) => value !== 0, { error: 'Change cannot be 0' }),
    reason: z.enum(['initial_stock', 'restock', 'damaged', 'lost', 'correction']),
    note: optional(text('Note', 500)),
  })
  .refine(({ reason, change }) => reason !== 'initial_stock' || change > 0, {
    error: 'Initial stock must be a positive change',
    path: ['change'],
  });

const byId = (items, id, label) => {
  const item = items.find(({ _id }) => _id === id);
  if (!item) throw new Failure(404, `${label} not found`);
  return item;
};
const now = () => new Date().toISOString();
const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

const publicVariant = (product, variant) => ({ ...variant, productId: product._id });

// The whole product with its category and all its variants.
function staffProduct(db, { categoryId, ...product }) {
  const category = db.categories.find(({ _id }) => _id === categoryId);
  return {
    ...product,
    category: category
      ? {
          _id: category._id,
          name: category.name,
          slug: category.slug,
          isActive: category.isActive,
        }
      : null,
    variants: product.variants.map((variant) => publicVariant(product, variant)),
  };
}

function ensureActiveCategory(db, categoryId) {
  if (!byId(db.categories, categoryId, 'Category').isActive) {
    throw new Failure(409, 'Category is inactive; activate it first');
  }
}

function ensureUnusedName(db, name, exceptId) {
  if (db.categories.some((item) => item._id !== exceptId && sameName(item.name, name))) {
    throw new Failure(409, 'A record with this name already exists.');
  }
}

function ensureUnusedSku(db, sku) {
  if (db.products.some(({ variants }) => variants.some((variant) => variant.sku === sku))) {
    throw new Failure(409, 'A record with this sku already exists.');
  }
}

function ensureUnusedPair(product, { _id, color: ofColor, size: ofSize }) {
  const isTaken = product.variants.some(
    (item) => item._id !== _id && item.color === ofColor && item.size === ofSize,
  );
  if (isTaken) {
    throw new Failure(409, 'This product already has a variant with the same size and color');
  }
}

const makeVariant = (fields) => ({
  _id: newId(),
  ...fields,
  stock: 0,
  initialStockSet: false,
  isActive: true,
  createdAt: now(),
});

// Admins and catalog managers only, on every route.
const handleStaff = (method, path, resolve) =>
  handle(method, `/admin${path}`, (info) => {
    const actor = authenticate(info.request, info.db, { roles: ['admin', 'catalog_manager'] });
    const names = [...path.matchAll(/:(\w+)/g)].map(([, name]) => name);
    return resolve({ ...info, actor, params: readParams(info.params, ...names) });
  });

export const catalogAdminHandlers = [
  handleStaff('get', '/categories', ({ request, db }) => {
    const query = readQuery(request, z.object(pagination));
    const sorted = db.categories
      .map((category) => ({
        ...category,
        productCount: db.products.filter(({ categoryId }) => categoryId === category._id).length,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    const { items, meta } = pageOf(sorted, query);
    return ok({ categories: items }, { meta });
  }),

  handleStaff('post', '/categories', async ({ request, db }) => {
    const fields = await readBody(request, createCategorySchema);
    ensureUnusedName(db, fields.name);
    const slug = slugOf(fields.name);
    if (db.categories.some((item) => item.slug === slug)) {
      throw new Failure(409, 'A record with this slug already exists.');
    }
    const category = { _id: newId(), ...fields, slug, isActive: true, createdAt: now() };
    db.categories.push(category);
    return ok({ category }, { status: 201 });
  }),

  handleStaff('patch', '/categories/:id', async ({ request, params, db }) => {
    const changes = await readBody(request, updateCategorySchema);
    const category = byId(db.categories, params.id, 'Category');
    if (changes.name) ensureUnusedName(db, changes.name, category._id);
    mergePatch(category, changes);
    return ok({ category });
  }),

  handleStaff('delete', '/categories/:id', ({ params, db }) => {
    if (db.products.some(({ categoryId }) => categoryId === params.id)) {
      throw new Failure(409, 'Category still has products; hide it instead (isActive: false)');
    }
    const category = byId(db.categories, params.id, 'Category');
    db.categories = db.categories.filter((item) => item !== category);
    return ok(null);
  }),

  handleStaff('get', '/products', ({ request, db }) => {
    const { q, isActive: wanted, categoryId, ...query } = readQuery(request, listProductsSchema);
    const text = q?.toLowerCase();
    const matches = ({ title, variants }) =>
      title.toLowerCase().includes(text) ||
      variants.some(({ sku }) => sku.toLowerCase().includes(text));
    const found = newestFirst(db.products)
      .filter((product) => !text || matches(product))
      .filter((product) => wanted === undefined || product.isActive === wanted)
      .filter((product) => !categoryId || product.categoryId === categoryId);
    const { items, meta } = pageOf(found, query);
    return ok({ products: items.map((product) => staffProduct(db, product)) }, { meta });
  }),

  handleStaff('post', '/products', async ({ request, db, actor }) => {
    const {
      variants,
      images = [],
      attributes = [],
      ...fields
    } = await readBody(request, createProductSchema);
    ensureActiveCategory(db, fields.categoryId);
    const slug = slugOf(fields.title);
    if (db.products.some((item) => item.slug === slug)) {
      throw new Failure(409, 'A product with a similar title already exists; change the title');
    }
    const product = {
      _id: newId(),
      ...fields,
      slug,
      images,
      attributes,
      isActive: true,
      createdAt: now(),
      variants: [],
    };
    for (const variant of variants) {
      ensureUnusedSku(db, variant.sku);
      product.variants.push(makeVariant(variant));
    }
    db.products.push(product);
    recordAudit(db, {
      actor,
      action: 'product.created',
      entityType: 'Product',
      entityId: product._id,
      after: {
        title: product.title,
        categoryId: product.categoryId,
        variants: product.variants.map((item) => ({
          variantId: item._id,
          sku: item.sku,
          price: item.price,
        })),
      },
    });
    const created = product.variants.map((item) => publicVariant(product, item));
    return ok({ product: omit(product, 'variants'), variants: created }, { status: 201 });
  }),

  handleStaff('get', '/products/:id', ({ params, db }) =>
    ok({ product: staffProduct(db, byId(db.products, params.id, 'Product')) }),
  ),

  handleStaff('patch', '/products/:id', async ({ request, params, db }) => {
    const changes = await readBody(request, updateProductSchema);
    if (changes.categoryId) ensureActiveCategory(db, changes.categoryId);
    const product = byId(db.products, params.id, 'Product');
    mergePatch(product, changes);
    return ok({ product: omit(product, 'variants') });
  }),

  handleStaff('delete', '/products/:id', ({ params, db, actor }) => {
    const product = byId(db.products, params.id, 'Product');
    if (product.variants.some((variant) => variant.stock > 0)) {
      throw new Failure(
        409,
        'Product still has stock; bring it to 0 with an inventory adjustment, or hide the product (isActive: false)',
      );
    }
    const isOrdered = db.orders.some(
      ({ status, items }) =>
        CANCELLABLE.includes(status) && items.some(({ productId }) => productId === product._id),
    );
    if (isOrdered) {
      throw new Failure(
        409,
        'Product is in an order that can still be cancelled; hide it instead (isActive: false)',
      );
    }
    db.products = db.products.filter((item) => item !== product);
    recordAudit(db, {
      actor,
      action: 'product.deleted',
      entityType: 'Product',
      entityId: product._id,
      before: {
        title: product.title,
        slug: product.slug,
        categoryId: product.categoryId,
        variants: product.variants.map((item) => ({
          variantId: item._id,
          sku: item.sku,
          price: item.price,
        })),
      },
    });
    return ok(null);
  }),

  handleStaff('post', '/products/:id/variants', async ({ request, params, db, actor }) => {
    const fields = await readBody(request, createVariantSchema);
    const product = byId(db.products, params.id, 'Product');
    ensureUnusedSku(db, fields.sku);
    ensureUnusedPair(product, fields);
    const variant = makeVariant(fields);
    product.variants.push(variant);
    recordAudit(db, {
      actor,
      action: 'variant.created',
      entityType: 'Variant',
      entityId: variant._id,
      after: { productId: product._id, sku: variant.sku, price: variant.price },
    });
    return ok({ variant: publicVariant(product, variant) }, { status: 201 });
  }),

  handleStaff(
    'patch',
    '/products/:id/variants/:variantId',
    async ({ request, params, db, actor }) => {
      const changes = await readBody(request, updateVariantSchema);
      const product = db.products.find(({ _id }) => _id === params.id);
      const variant = byId(product?.variants ?? [], params.variantId, 'Variant');
      const before = variant.price;
      mergePatch(variant, changes);
      ensureUnusedPair(product, variant);
      if (variant.price !== before) {
        recordAudit(db, {
          actor,
          action: 'variant.price_changed',
          entityType: 'Variant',
          entityId: variant._id,
          before: { price: before },
          after: { price: variant.price },
        });
      }
      return ok({ variant: publicVariant(product, variant) });
    },
  ),

  handleStaff(
    'post',
    '/variants/:variantId/stock-adjustments',
    async ({ request, params, db, actor }) => {
      const { change, reason, note } = await readBody(request, adjustmentSchema);
      const product = db.products.find(({ variants }) =>
        variants.some(({ _id }) => _id === params.variantId),
      );
      const variant = byId(product?.variants ?? [], params.variantId, 'Variant');
      const isFirst = reason === 'initial_stock';
      if (isFirst && variant.initialStockSet) {
        throw new Failure(
          409,
          'Initial stock is already set for this variant; use restock or correction',
        );
      }
      if (!isFirst && !variant.initialStockSet) {
        throw new Failure(409, 'Set the initial stock first (reason: initial_stock)');
      }
      if (variant.stock + change < 0) {
        throw new Failure(409, 'Not enough stock for this change');
      }
      variant.stock += change;
      variant.initialStockSet = true;
      recordAudit(db, {
        actor,
        action: 'variant.stock_adjusted',
        entityType: 'Variant',
        entityId: variant._id,
        before: { stock: variant.stock - change },
        after: { stock: variant.stock },
        reason,
        note,
        meta: { change },
      });
      return ok({ variant: publicVariant(product, variant) });
    },
  ),
];
