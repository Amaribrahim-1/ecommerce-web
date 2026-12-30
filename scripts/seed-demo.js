// Fills the store with demo products, through the API like any staff member.
//
//   npm run seed:demo
//
// It asks for the email and password of an admin or catalog manager, or reads
// them from DEMO_STAFF_EMAIL and DEMO_STAFF_PASSWORD. The API address is
// VITE_API_URL, from the environment or .env.local.
//
// Safe to run again: it adds what is missing, finishes what was interrupted,
// and never changes or deletes anything that is already there.
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { DEMO_CATEGORIES, DEMO_PRODUCTS } from '../src/mocks/catalog.js';

function createClient(apiUrl) {
  let token;
  const send = async (method, path, body) => {
    let response;
    try {
      response = await fetch(apiUrl + path, {
        method,
        headers: {
          ...(token && { Authorization: `Bearer ${token}` }),
          ...(body && { 'Content-Type': 'application/json' }),
        },
        body: body && JSON.stringify(body),
      });
    } catch (cause) {
      throw new Error(`No answer from ${apiUrl}. Is the backend running?`, { cause });
    }
    const payload = await response.json().catch(() => null);
    if (response.ok && payload) return payload;
    const details = payload?.details?.map(({ path: field, message }) => `${field}: ${message}`);
    const reason = details?.join(', ') || payload?.message || 'unexpected answer';
    throw Object.assign(new Error(`${method} ${path}: ${response.status} ${reason}`), {
      status: response.status,
    });
  };
  return {
    setToken: (value) => (token = value),
    post: async (path, body) => (await send('POST', path, body)).data,
    // Every page of a list.
    all: async (path, key) => {
      const items = [];
      for (let page = 1, totalPages = 1; page <= totalPages; page += 1) {
        const { data, meta } = await send('GET', `${path}?limit=100&page=${page}`);
        items.push(...data[key]);
        totalPages = meta.totalPages;
      }
      return items;
    },
  };
}

export async function seedDemo({ apiUrl, email, password, log = console.log }) {
  const client = createClient(apiUrl);
  const { user, token } = await client.post('/auth/login', { email, password });
  if (!['admin', 'catalog_manager'].includes(user.role)) {
    throw new Error(`${email} is a ${user.role}. Use an admin or a catalog manager.`);
  }
  client.setToken(token);

  const counts = { categories: 0, products: 0, stock: 0, skipped: 0 };
  // Someone else's data is in the way: say so and go on with the rest.
  const skip = (what, error) => {
    if (error.status !== 409) throw error;
    counts.skipped += 1;
    log(`  skipped ${what}: ${error.message}`);
  };

  const categoryIds = new Map();
  for (const { _id, name } of await client.all('/categories', 'categories')) {
    categoryIds.set(name.toLowerCase(), _id);
  }
  for (const category of DEMO_CATEGORIES) {
    const key = category.name.toLowerCase();
    if (categoryIds.has(key)) continue;
    try {
      const created = await client.post('/admin/categories', category);
      categoryIds.set(key, created.category._id);
      counts.categories += 1;
      log(`  category ${category.name}`);
    } catch (error) {
      skip(`category "${category.name}" (hidden by staff?)`, error);
    }
  }

  // The SKU never changes, so it tells which demo products are already there.
  const existing = new Map();
  for (const { variants } of await client.all('/admin/products', 'products')) {
    for (const variant of variants) existing.set(variant.sku, variant);
  }

  for (const { category, variants, ...fields } of DEMO_PRODUCTS) {
    let saved = variants.map(({ sku }) => existing.get(sku)).filter(Boolean);
    if (saved.length === 0) {
      const categoryId = categoryIds.get(category.toLowerCase());
      if (!categoryId) continue;
      try {
        const body = {
          ...fields,
          categoryId,
          variants: variants.map(({ sku, color, size, price }) => ({ sku, color, size, price })),
        };
        saved = (await client.post('/admin/products', body)).variants;
        counts.products += 1;
        log(`  product ${fields.title}`);
      } catch (error) {
        skip(`product "${fields.title}"`, error);
        continue;
      }
    }

    // A new variant has no stock until its first adjustment. The ones that are
    // sold out in the demo stay like that.
    for (const { _id, sku, initialStockSet } of saved) {
      const stock = variants.find((variant) => variant.sku === sku)?.stock;
      if (initialStockSet || !stock) continue;
      try {
        await client.post(`/admin/variants/${_id}/stock-adjustments`, {
          change: stock,
          reason: 'initial_stock',
          note: 'Demo data',
        });
        counts.stock += 1;
      } catch (error) {
        skip(`stock of ${sku}`, error);
      }
    }
  }
  return counts;
}

export async function askCredentials() {
  const { DEMO_STAFF_EMAIL: email, DEMO_STAFF_PASSWORD: password } = process.env;
  if (email && password) return { email, password };
  if (!process.stdin.isTTY) {
    throw new Error('Set DEMO_STAFF_EMAIL and DEMO_STAFF_PASSWORD, or run it in a terminal.');
  }
  // The password is not shown while it is typed.
  let hidden = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!hidden) process.stdout.write(chunk, encoding);
      done();
    },
  });
  const prompt = createInterface({ input: process.stdin, output, terminal: true });
  try {
    const typedEmail = await prompt.question('Staff email: ');
    process.stdout.write('Password (hidden): ');
    hidden = true;
    const typedPassword = await prompt.question('');
    process.stdout.write('\n');
    return { email: typedEmail.trim(), password: typedPassword };
  } finally {
    prompt.close();
  }
}

if (import.meta.main) {
  try {
    process.loadEnvFile('.env.local');
  } catch {
    // No such file: the environment or the default is used.
  }
  const apiUrl = (process.env.VITE_API_URL || 'http://localhost:3000/api/v1').replace(/\/+$/, '');
  try {
    console.log(`Adding demo products to ${apiUrl}`);
    const counts = await seedDemo({ apiUrl, ...(await askCredentials()) });
    console.log(
      `Done. Added ${counts.categories} categories, ${counts.products} products and the stock of ${counts.stock} variants; skipped ${counts.skipped}.`,
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
