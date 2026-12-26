import { DEMO_CATEGORIES, DEMO_PRODUCTS } from './catalog';
import { DEMO_PASSWORD } from './demo-mode';
import { newId } from './ids';
import { seedCoupons, seedOrders, seedStaffWork } from './order-data';

// The demo API's data. It lives in this browser's localStorage, so a reload
// keeps it. Nothing here ever reaches the real API.
const KEY = 'dukkan.demo-db';

// Only so that a real password typed into the demo is not stored as text.
export async function hash(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`demo:${text}`));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

// The backend also spells Arabic in English letters; here such a name gets a
// link made of its id instead.
export const slugOf = (text) =>
  text
    .toLowerCase()
    .replace(/'/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || `item-${newId().slice(-6)}`;

// The only way an entry gets in the demo audit log.
export function recordAudit(db, { actor, createdAt = new Date().toISOString(), ...entry }) {
  db.auditLogs.push({
    _id: newId(),
    actorId: actor._id,
    actorRole: actor.role,
    ...entry,
    createdAt,
  });
}

// Not in the store: a product in a hidden category, and a hidden product that is
// still in Mona's cart.
const HIDDEN_CATEGORY = { name: 'Winter scarves', isActive: false };
const STAFF_ONLY_PRODUCTS = [
  {
    category: 'Winter scarves',
    title: 'Ribbed wool scarf',
    images: [],
    attributes: [{ name: 'Material', value: 'Wool' }],
    variants: [
      { sku: 'DKN-SCF-GREY', color: 'grey', price: 38000, stock: 6 },
      { sku: 'DKN-SCF-NAVY', color: 'navy', price: 38000, stock: 0 },
    ],
  },
  {
    category: 'Bags',
    title: 'Canvas beach tote',
    images: [],
    attributes: [],
    variants: [{ sku: 'DKN-TOT-SAND', color: 'sand', price: 45000, stock: 9 }],
    isActive: false,
  },
];

function seedCatalog() {
  const categories = [...DEMO_CATEGORIES, HIDDEN_CATEGORY].map((category) => ({
    _id: newId(),
    ...category,
    slug: slugOf(category.name),
    isActive: category.isActive ?? true,
  }));
  const products = [...STAFF_ONLY_PRODUCTS, ...DEMO_PRODUCTS].map(
    ({ category, variants, ...fields }, index) => ({
      _id: newId(),
      isActive: true,
      ...fields,
      slug: slugOf(fields.title),
      categoryId: categories.find(({ name }) => name === category)._id,
      createdAt: new Date(Date.UTC(2026, 0, 1 + index)).toISOString(),
      variants: variants.map((variant) => ({
        _id: newId(),
        isActive: true,
        initialStockSet: true,
        ...variant,
      })),
    }),
  );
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

function seedShipping() {
  const zone = (name, fee, governorates, isActive = true) => ({
    _id: newId(),
    name,
    fee,
    governorates,
    isActive,
    createdAt: '2026-01-02T09:00:00.000Z',
  });
  return [
    zone('Red Sea and Sinai', 14000, ['red_sea', 'south_sinai', 'north_sinai'], false),
    zone('Canal cities', 7500, ['port_said', 'ismailia', 'suez']),
    zone('Delta', 7500, [
      'dakahlia',
      'sharqia',
      'gharbia',
      'monufia',
      'kafr_el_sheikh',
      'damietta',
      'beheira',
    ]),
    zone('Alexandria', 6500, ['alexandria', 'matrouh']),
    zone('Greater Cairo', 5000, ['cairo', 'giza', 'qalyubia']),
  ];
}

// The log starts with what the demo catalog and accounts would have left in it.
function seedAudit(db) {
  db.auditLogs = [];
  const actor = (role) => db.users.find((user) => user.role === role);
  const [admin, manager] = [actor('admin'), actor('catalog_manager')];
  if (!admin || !manager) return;
  const at = (day, hour) => new Date(Date.UTC(2026, 1, day, hour)).toISOString();

  for (const [index, product] of db.products.slice(-24).entries()) {
    recordAudit(db, {
      actor: manager,
      action: 'product.created',
      entityType: 'Product',
      entityId: product._id,
      after: {
        title: product.title,
        categoryId: product.categoryId,
        variants: product.variants.map(({ _id, sku, price }) => ({ variantId: _id, sku, price })),
      },
      createdAt: at(1 + Math.floor(index / 4), 8 + (index % 4)),
    });
  }
  for (const { _id, name, governorates, fee } of db.shippingZones) {
    recordAudit(db, {
      actor: admin,
      action: 'shipping_zone.created',
      entityType: 'ShippingZone',
      entityId: _id,
      after: { name, governorates, fee },
      createdAt: at(8, 10),
    });
  }
  const variant = db.products.at(-1).variants[0];
  recordAudit(db, {
    actor: manager,
    action: 'variant.price_changed',
    entityType: 'Variant',
    entityId: variant._id,
    before: { price: variant.price - 4000 },
    after: { price: variant.price },
    createdAt: at(10, 13),
  });
  recordAudit(db, {
    actor: manager,
    action: 'variant.stock_adjusted',
    entityType: 'Variant',
    entityId: variant._id,
    before: { stock: variant.stock + 2 },
    after: { stock: variant.stock },
    reason: 'damaged',
    note: 'Box 7 got wet in the warehouse',
    meta: { change: -2 },
    createdAt: at(11, 9),
  });
  const operator = actor('order_operator');
  if (!operator) return;
  recordAudit(db, {
    actor: admin,
    action: 'user.role_changed',
    entityType: 'User',
    entityId: operator._id,
    before: { role: 'customer' },
    after: { role: 'order_operator' },
    createdAt: at(12, 11),
  });
}

// Demo data saved by an older version of the demo keeps what it has.
function upgrade(db) {
  if (!db.products) Object.assign(db, seedCatalog(), { carts: {} });
  if (!db.auditLogs) {
    for (const variant of db.products.flatMap(({ variants }) => variants)) {
      variant.initialStockSet ??= true;
    }
    db.shippingZones = seedShipping();
    seedAudit(db);
  }
  if (!db.orders) Object.assign(db, { coupons: seedCoupons(), orders: seedOrders(db) });
  if (!db.returnRequests) {
    for (const coupon of db.coupons) coupon.createdAt ??= coupon.startsAt;
    seedStaffWork(db);
  }
  return db;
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
  return upgrade({
    users,
    ...catalog,
    carts: { [users[0]._id]: seedCart(catalog) },
    tokens: {},
    resets: {},
  });
}

export async function loadDb() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved?.users) return upgrade(saved);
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
