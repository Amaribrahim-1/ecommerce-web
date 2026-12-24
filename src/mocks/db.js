// The demo API's data. It lives in this browser's localStorage, so a reload
// keeps it. Nothing here ever reaches the real API.
const KEY = 'dukkan.demo-db';

export const DEMO_PASSWORD = 'demo-password';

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
  return {
    users: [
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
    ],
    tokens: {},
    resets: {},
  };
}

export async function loadDb() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved?.users) return saved;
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
