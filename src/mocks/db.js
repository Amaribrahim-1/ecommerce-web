import { DEMO_CATEGORIES, DEMO_PRODUCTS } from './catalog';
import { DEMO_PASSWORD } from './demo-mode';

// The demo API's data. It lives in this browser's localStorage, so a reload
// keeps it. Nothing here ever reaches the real API.
const KEY = 'dukkan.demo-db';

// Only so that a real password typed into the demo is not stored as text.
export async function hash(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`demo:${text}`));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function randomHex(bytes) {
  const values = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(values, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export const newId = () => randomHex(12);

const slugOf = (text) =>
  text
    .toLowerCase()
    .replace(/'/g, '')
    .replace(/[^a-z0-9]+/g, '-');

function seedCatalog() {
  const categories = DEMO_CATEGORIES.map((category) => ({
    _id: newId(),
    ...category,
    slug: slugOf(category.name),
    isActive: true,
  }));
  // Hidden from the store, but still in Mona's cart.
  const hidden = {
    category: 'Bags',
    title: 'Canvas beach tote',
    images: [],
    attributes: [],
    variants: [{ sku: 'DKN-TOT-SAND', color: 'sand', price: 45000, stock: 9 }],
    isActive: false,
  };
  const products = [hidden, ...DEMO_PRODUCTS].map(({ category, variants, ...fields }, index) => ({
    _id: newId(),
    isActive: true,
    ...fields,
    slug: slugOf(fields.title),
    categoryId: categories.find(({ name }) => name === category)._id,
    createdAt: new Date(Date.UTC(2026, 0, 1 + index)).toISOString(),
    variants: variants.map((variant) => ({ _id: newId(), isActive: true, ...variant })),
  }));
  return { categories, products };
}

// One line that is fine, one short on stock and one no longer sold.
function seedCart({ products }) {
  const line = (sku, quantity, stock) => {
    const variant = products.flatMap(({ variants }) => variants).find((item) => item.sku === sku);
    if (stock !== undefined) variant.stock = stock;
    return { variantId: variant._id, quantity };
  };
  return [line('DKN-CHK-BLUE-M', 2), line('DKN-LIN-BEIGE-S', 3, 1), line('DKN-TOT-SAND', 1)];
}

async function seed() {
  const passwordHash = await hash(DEMO_PASSWORD);
  const createdAt = new Date().toISOString();
  const user = (name, email, phone, role, addresses = []) => ({
    _id: newId(),
    name,
    email,
    phone,
    role,
    isActive: true,
    addresses,
    createdAt,
    updatedAt: createdAt,
    passwordHash,
  });
  const users = [
    user('Mona Adel', 'customer@demo.test', '01012345678', 'customer', [
      {
        _id: newId(),
        label: 'Home',
        recipientName: 'Mona Adel',
        phone: '01012345678',
        governorate: 'cairo',
        city: 'Nasr City',
        street: 'Abbas El Akkad Street',
        building: '14',
        apartment: 'Floor 3, flat 8',
        isDefault: true,
      },
    ]),
    user('Karim Fouad', 'admin@demo.test', '01112345678', 'admin'),
    user('Salma Nabil', 'catalog@demo.test', '01212345678', 'catalog_manager'),
    user('Youssef Hany', 'orders@demo.test', '01512345678', 'order_operator'),
    { ...user('Closed Account', 'closed@demo.test', '01012345679', 'customer'), isActive: false },
  ];
  const catalog = seedCatalog();
  return {
    users,
    ...catalog,
    carts: { [users[0]._id]: seedCart(catalog) },
    tokens: {},
    resets: {},
  };
}

export async function loadDb() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    // Demo data saved before the store had products keeps its accounts.
    if (saved?.users) return saved.products ? saved : { ...saved, ...seedCatalog(), carts: {} };
  } catch {
    // Unreadable demo data: start again.
  }
  const db = await seed();
  saveDb(db);
  return db;
}

export function saveDb(db) {
  localStorage.setItem(KEY, JSON.stringify(db));
}
