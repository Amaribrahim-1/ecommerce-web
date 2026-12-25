import { z } from 'zod';
import { Failure, handle, ok, readQuery } from './core';

// Follows the public side of the backend's catalog module.
const positiveInt = z.coerce.number().int().min(1);
const pagination = {
  page: positiveInt.default(1),
  limit: positiveInt.overwrite((limit) => Math.min(limit, 100)).default(20),
};
const categoriesQuerySchema = z.object(pagination);
const productsQuerySchema = z
  .object({
    ...pagination,
    q: z.string().trim().min(1, { error: 'q cannot be empty' }).max(100).optional(),
    category: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .optional(),
    minPrice: positiveInt.optional(),
    maxPrice: positiveInt.optional(),
    inStock: z.literal('true', { error: 'inStock can only be true' }).optional(),
    sort: z.enum(['newest', 'price', '-price', 'relevance']).optional(),
  })
  .refine(({ minPrice, maxPrice }) => !(minPrice > maxPrice), {
    error: 'minPrice cannot be greater than maxPrice',
    path: ['minPrice'],
  })
  .refine(({ q, sort }) => sort !== 'relevance' || q, {
    error: 'sort=relevance needs a search text (q)',
    path: ['sort'],
  });

const onlyActive = (items) => items.filter((item) => item.isActive);

function pageOf(items, { page, limit }) {
  const meta = { page, limit, total: items.length, totalPages: Math.ceil(items.length / limit) };
  return { items: items.slice((page - 1) * limit, page * limit), meta };
}

// The purchasable rule: product, category and at least one variant are active.
function listedProducts(db) {
  const categories = new Map(onlyActive(db.categories).map((item) => [item._id, item]));
  return onlyActive(db.products)
    .map((product) => ({
      ...product,
      category: categories.get(product.categoryId),
      variants: onlyActive(product.variants),
    }))
    .filter(({ category, variants }) => category && variants.length > 0);
}

// Roughly what the search index does: any word of the title that is the same
// word (singular or plural) or starts with the searched one, from 3 letters.
const words = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
// dresses and dress, shirts and shirt.
const singular = (word) => word.replace(/(?<=ss|sh|ch|x)es$|(?<!s)s$/, '');
const matches = (title, search) =>
  words(title).some(
    (word) =>
      singular(word) === singular(search) || (search.length >= 3 && word.startsWith(search)),
  );
const scoreOf = (title, q) => words(q).filter((word) => matches(title, word)).length;

const comparers = {
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  price: (a, b) => a.minPrice - b.minPrice,
  '-price': (a, b) => b.minPrice - a.minPrice,
  relevance: (a, b) => b.score - a.score,
};

export const catalogHandlers = [
  handle('get', '/categories', ({ request, db }) => {
    const query = readQuery(request, categoriesQuerySchema);
    const sorted = onlyActive(db.categories)
      .map(({ _id, name, slug, description }) => ({ _id, name, slug, description }))
      .sort((a, b) => a.name.localeCompare(b.name));
    const { items, meta } = pageOf(sorted, query);
    return ok({ categories: items }, { meta });
  }),

  handle('get', '/products', ({ request, db }) => {
    const { q, category, minPrice, maxPrice, inStock, ...query } = readQuery(
      request,
      productsQuerySchema,
    );
    const found = listedProducts(db)
      .filter((product) => !category || product.category.slug === category)
      // One variant has to meet every condition, as in the API.
      .filter(({ variants }) =>
        variants.some(
          ({ price, stock }) =>
            !(price < minPrice) && !(price > maxPrice) && (!inStock || stock > 0),
        ),
      )
      .map(({ _id, title, slug, images, variants, createdAt }) => ({
        _id,
        title,
        slug,
        image: images[0] ?? null,
        minPrice: Math.min(...variants.map(({ price }) => price)),
        maxPrice: Math.max(...variants.map(({ price }) => price)),
        inStock: variants.some(({ stock }) => stock > 0),
        createdAt,
        score: q ? scoreOf(title, q) : 1,
      }))
      .filter(({ score }) => score > 0)
      .sort(comparers[query.sort ?? (q ? 'relevance' : 'newest')]);
    const { items, meta } = pageOf(found, query);
    for (const item of items) {
      delete item.createdAt;
      delete item.score;
    }
    return ok({ products: items }, { meta });
  }),

  handle('get', '/products/:slug', ({ params, db }) => {
    const product = listedProducts(db).find(({ slug }) => slug === params.slug);
    if (!product) throw new Failure(404, 'Product not found');
    const { _id, title, slug, description, images, attributes, category, variants } = product;
    return ok({
      product: {
        _id,
        title,
        slug,
        description,
        images,
        attributes,
        category: { name: category.name, slug: category.slug },
        variants: variants.map((variant) => ({
          _id: variant._id,
          size: variant.size,
          color: variant.color,
          price: variant.price,
          inStock: variant.stock > 0,
        })),
      },
    });
  }),
];
