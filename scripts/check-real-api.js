// Takes two real orders through the whole shop, in the UI, on the real API.
//
//   npm run dev          (in another terminal, and the backend too)
//   npm run check:real
//
// The end-to-end tests run on the demo API. This is the check that the real one
// behaves the same: one order from placed to delivered and paid, one cancelled
// from packing with its stock and coupon back, two tabs on one order, a return
// that is refused and one that ends in a refund, the audit log, and what each
// staff role may open. It asks for the email and password of an
// admin, or reads them from DEMO_STAFF_EMAIL and DEMO_STAFF_PASSWORD.
//
// For a development database only. Each run leaves one customer, two orders, two
// return requests, one stopped coupon and two deactivated staff accounts, all
// named "Check".
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium, expect as baseExpect } from '@playwright/test';
import { askCredentials } from './seed-demo.js';

// The database can be far away, so an answer may take a while.
const expect = baseExpect.configure({ timeout: 15_000 });
const NO_ID = '0'.repeat(24);

const FORBIDDEN = 'Your role does not include this page';
const CATALOG = ['categories', 'products', 'products/new', 'low-stock'];
const ORDERS = ['orders', 'returns'];
const ADMIN_ONLY = ['sales', 'coupons', 'shipping', 'staff', 'audit-log'];

// From the backend's docs/design/permissions-matrix.md. An allowed request with an
// unknown id or without its body changes nothing: 404 or 400 is then a "yes".
const REQUESTS = [
  ['GET', '/admin/users', ['admin']],
  ['GET', '/admin/audit-logs', ['admin']],
  ['GET', '/admin/categories', ['admin', 'catalog_manager']],
  ['GET', '/admin/coupons', ['admin']],
  ['GET', '/admin/shipping-zones', ['admin']],
  ['GET', '/admin/products', ['admin', 'catalog_manager']],
  ['POST', `/admin/variants/${NO_ID}/stock-adjustments`, ['admin', 'catalog_manager']],
  ['GET', '/admin/orders', ['admin', 'order_operator']],
  ['POST', `/admin/orders/${NO_ID}/mark-paid`, ['admin', 'order_operator']],
  ['POST', `/admin/orders/${NO_ID}/cancel`, ['admin', 'order_operator']],
  ['GET', '/admin/return-requests', ['admin', 'order_operator']],
  ['PATCH', `/admin/return-requests/${NO_ID}`, ['admin', 'order_operator']],
  ['GET', '/users/me/return-requests', ['customer']],
  ['GET', '/cart', ['customer']],
  ['GET', '/users/me/orders', ['customer']],
  ['GET', '/users/me/addresses', ['customer']],
];

const main = (page) => page.getByRole('main');
const row = (page, text) => main(page).getByRole('listitem').filter({ hasText: text });
const now = (page) => page.locator('[aria-current=step]');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const press = (scope, name) => button(scope, name).click();

async function logIn(page, email, password) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await press(page, 'Log in');
  const overview = page.getByRole('heading', { level: 1, name: 'Overview' });
  const refusal = page.getByRole('alert').first();
  await expect(overview.or(refusal)).toBeVisible();
  if (await refusal.isVisible()) throw new Error(`Login: ${await refusal.textContent()}`);
}

export async function registerCustomer(page, { email, password }) {
  await page.goto('/register');
  await page.getByLabel('Full name').fill('Check Customer');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mobile number').fill('01012345678');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Password again', { exact: true }).fill(password);
  await press(page, 'Create account');
  await expect(page.getByRole('button', { name: /Check Customer/ })).toBeVisible();
}

// Asks the API from inside the page, with the session of whoever is logged in.
const ask = (page, apiUrl, method, route) =>
  page.evaluate(
    async ([url, verb]) => {
      const saved = Object.keys(localStorage).find((key) => /session/.test(key));
      const { token } = JSON.parse(localStorage.getItem(saved) ?? '{}');
      const response = await fetch(url, {
        method: verb,
        headers: { ...(token && { Authorization: `Bearer ${token}` }) },
      });
      return { status: response.status, body: await response.json() };
    },
    [apiUrl + route, method],
  );

// Addresses of variants that can be bought now, from different products.
export async function findVariants(page, apiUrl, count) {
  const { body } = await ask(page, apiUrl, 'GET', '/products?inStock=true&limit=20');
  const found = [];
  for (const { slug } of body.data.products) {
    const { data } = (await ask(page, apiUrl, 'GET', `/products/${slug}`)).body;
    const variant = data.product.variants.find(({ inStock }) => inStock);
    if (!variant) continue;
    const { size, color } = variant;
    const chosen = new URLSearchParams({ ...(size && { size }), ...(color && { color }) });
    found.push(`/products/${slug}?${chosen}`);
    if (found.length === count) return found;
  }
  throw new Error(`The store needs ${count} products in stock. Try: npm run seed:demo`);
}

export async function placeOrder(page, productUrl, { coupon } = {}) {
  await page.goto(productUrl);
  await press(page, 'Add to cart');
  // The message comes with the server's answer; the line under the button does not wait.
  await expect(page.getByText('Added to your cart')).toBeVisible();
  await expect(page.getByText('You have 1 of this in your cart.')).toBeVisible();
  await page.goto('/cart');
  await expect(main(page).locator('h3 a[href^="/products/"]').first()).toBeVisible();
  await page.goto('/checkout');
  const placeButton = page.getByRole('button', { name: /^Place order/ });
  const noAddress = page.getByText('Add an address to see the total.');
  await expect(placeButton.or(noAddress)).toBeVisible();
  if (await noAddress.isVisible()) {
    await press(page, 'Add address');
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Name this address').fill('Home');
    await dialog.getByLabel('Governorate').selectOption('cairo');
    await expect(dialog.getByLabel('Governorate')).toHaveAccessibleDescription(/^Delivery there/);
    await dialog.getByLabel('City or area').fill('Maadi');
    await dialog.getByLabel('Street').fill('Station Street');
    await dialog.getByLabel('Building').fill('3');
    await press(dialog, 'Add address');
    await expect(dialog).toBeHidden();
  }
  if (coupon) {
    await page.getByLabel('Coupon code').fill(coupon);
    await press(page, 'Apply');
    await expect(page.getByText(`${coupon} is applied: 10% off`)).toBeVisible();
  }
  await expect(placeButton).toBeEnabled();
  await placeButton.click();
  await expect(page.getByText('Thank you, we have your order')).toBeVisible();
  if (coupon) await expect(page.getByText(`Discount, ${coupon}`)).toBeVisible();
  return new URL(page.url()).pathname.split('/').at(-1);
}

async function addStaff(page, { name, email, password, role }) {
  await page.goto('/dashboard/staff');
  await press(page, 'Add staff');
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Full name').fill(name);
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByLabel('Mobile number').fill('01012345678');
  await dialog.getByLabel('Role').selectOption(role);
  await dialog.getByLabel('First password', { exact: true }).fill(password);
  await press(dialog, 'Add staff member');
  await expect(row(page, email)).toBeVisible();
}

async function addCoupon(page, code) {
  await page.goto('/dashboard/coupons');
  await press(page, 'Add coupon');
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Code').fill(code);
  await dialog.getByLabel('Percentage', { exact: true }).fill('10');
  await dialog.getByLabel('Last day').fill('2099-12-31');
  await press(dialog, 'Add coupon');
  await expect(row(page, code)).toContainText('Used 0 times');
}

// From placed to delivered and paid. A second tab stays behind twice, and must be
// told so, not change the order.
async function deliverAndConfirmCash(page, id) {
  const url = `/dashboard/orders/${id}`;
  const lateTab = await page.context().newPage();
  const question = page.getByRole('alertdialog');
  const isTold = async () => {
    await expect(lateTab.getByText('Someone else has just changed this order')).toBeVisible();
  };
  await page.goto(url);
  await press(page, 'Confirm order');
  await expect(now(page)).toContainText('Confirmed');

  await lateTab.goto(url);
  await expect(button(lateTab, 'Start packing')).toBeVisible();
  await press(page, 'Start packing');
  await expect(now(page)).toContainText('Being prepared');
  await press(lateTab, 'Start packing');
  await isTold();
  await expect(now(lateTab)).toContainText('Being prepared');

  await press(page, 'Ship order');
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Courier').fill('Bosta');
  await dialog.getByLabel('Note for the customer').fill('Check 4471.');
  await press(dialog, 'Ship order');
  await expect(now(page)).toContainText('With Bosta. Check 4471.');
  await expect(button(page, 'Cancel order')).toHaveCount(0);
  await press(page, 'Mark as delivered');
  await press(question, 'Mark as delivered');
  await expect(now(page)).toContainText('The cash is not confirmed yet');

  await lateTab.goto(url);
  await press(lateTab, 'Confirm cash');
  await press(page, 'Confirm cash');
  await press(question, 'Confirm cash');
  const paid = page.getByText(/^Paid in cash on/);
  await expect(paid).toBeVisible();
  const text = await paid.textContent();
  await press(lateTab.getByRole('alertdialog'), 'Confirm cash');
  await isTold();
  await expect(lateTab.getByText(text)).toBeVisible();
  await expect(page.getByRole('button', { name: /Confirm|Cancel|Ship|Mark/ })).toHaveCount(0);
  await lateTab.close();
  return text;
}

async function cancelFromPacking(page, id, reason) {
  await page.goto(`/dashboard/orders/${id}`);
  await press(page, 'Confirm order');
  await press(page, 'Start packing');
  await expect(now(page)).toContainText('Being prepared');
  await press(page, 'Cancel order');
  const dialog = page.getByRole('dialog');
  await press(dialog, 'Cancel order');
  await expect(dialog.getByLabel('Reason')).toHaveAccessibleDescription('Reason cannot be empty');
  await dialog.getByLabel('Reason').fill(reason);
  await press(dialog, 'Cancel order');
  await expect(now(page)).toContainText(`Staff cancelled it. Reason: ${reason}`);
}

async function askForReturn(page, orderId, reason) {
  await page.goto(`/account/orders/${orderId}`);
  await expect(page.getByText(/^You can ask until/)).toBeVisible();
  await press(page, 'Return items');
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('What is wrong with them?').fill(reason);
  await press(dialog, 'Send request');
  await expect(dialog).toBeHidden();
  await expect(page.getByText('We are looking at your request.')).toBeVisible();
  await expect(button(page, 'Return items')).toHaveCount(0);
}

// Refused with a reason first, then asked again and followed to the refund.
async function returnAndRefund({ customer, operator }, orderId, run) {
  const first = `Check return ${run}, first`;
  const second = `Check return ${run}, second`;
  const refusal = 'It has been washed';
  const question = operator.getByRole('alertdialog');

  await askForReturn(customer, orderId, first);
  await operator.goto('/dashboard/returns?status=requested');
  await row(operator, first)
    .getByRole('button', { name: /^Refuse/ })
    .click();
  const dialog = operator.getByRole('dialog');
  await dialog.getByLabel('Reason').fill(refusal);
  await press(dialog, 'Refuse');
  await expect(dialog).toBeHidden();
  await customer.goto(`/account/orders/${orderId}`);
  await expect(customer.getByText(`Reason: ${refusal}`)).toBeVisible();

  await askForReturn(customer, orderId, second);
  await operator.goto('/dashboard/returns');
  const request = row(operator, second);
  for (const step of ['Approve', 'Items received', 'Confirm refund']) {
    await request.getByRole('button', { name: new RegExp(`^${step}`) }).click();
    await press(question, step);
    await expect(question).toBeHidden();
  }
  await expect(request).toContainText(/Refunded: EGP [\d,.]+, without the delivery fee/);
  await expect(request).toContainText('The items are back in stock.');
  await expect(request.getByRole('button')).toHaveCount(0);

  await customer.goto(`/account/orders/${orderId}`);
  await expect(customer.getByText('the money is returned')).toBeVisible();
  await expect(customer.getByText('Nothing is left to return.')).toBeVisible();
}

// One entry for the refusal; for the other: approved, received, and two changes
// of the refund.
async function checkReturnHistory(page, apiUrl, orderId) {
  const { body } = await ask(page, apiUrl, 'GET', '/admin/return-requests?limit=100');
  const own = body.data.returnRequests.filter((request) => request.orderId === orderId);
  expect(own.map(({ status }) => status).sort()).toEqual(['received', 'rejected']);
  for (const { _id, status } of own) {
    const count = status === 'rejected' ? '1 entry' : '4 entries';
    await page.goto(history('ReturnRequest', _id));
    await expect(page.getByText(count, { exact: true })).toBeVisible();
    await expect(main(page).getByRole('listitem').first()).toContainText('Return for ORD-');
  }
}

// The lists that carry what the API added for this UI: the search by SKU, the
// categories with their counts, all staff in one list, and names in the audit log.
async function checkLists(page, apiUrl, orderId, operatorEmail) {
  const { data } = (await ask(page, apiUrl, 'GET', `/admin/orders/${orderId}`)).body;
  const { orderNumber, items } = data.order;
  await page.goto(`/dashboard/products?q=${encodeURIComponent(items[0].sku)}`);
  await expect(row(page, items[0].title).first()).toBeVisible();
  await page.goto('/dashboard/categories');
  const counts = main(page).getByRole('link', { name: /^\d+ products? in / });
  await expect(counts.first()).toBeVisible();
  await page.goto(`/dashboard/staff?email=${encodeURIComponent(operatorEmail)}`);
  await expect(row(page, operatorEmail)).toBeVisible();
  await page.goto(history('Order', orderId));
  await expect(main(page).getByRole('listitem').first()).toContainText(orderNumber);
}

async function openSections(page, sections, allowed) {
  for (const section of sections) {
    await page.goto(`/dashboard/${section}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText(FORBIDDEN)).toHaveCount(allowed.includes(section) ? 0 : 1);
    if (!allowed.includes(section)) continue;
    await page.waitForLoadState('networkidle');
    await expect(button(page, 'Try again')).toHaveCount(0);
  }
}

async function checkRole(page, apiUrl, role, allowed) {
  const secondTab = await page.context().newPage();
  await Promise.all([
    openSections(page, [...CATALOG, ...ORDERS], allowed),
    openSections(secondTab, ADMIN_ONLY, allowed),
  ]);
  await secondTab.close();
  await page.goto('/account/orders');
  await expect(page.getByText('This page is for customers')).toBeVisible();
  await Promise.all(
    REQUESTS.map(async ([method, route, roles]) => {
      const { status } = await ask(page, apiUrl, method, route);
      const isRefused = status === 403;
      if (isRefused === roles.includes(role) || status === 401 || status >= 500) {
        throw new Error(`${method} ${route} answered ${status} to the ${role}`);
      }
    }),
  );
}

async function addAndDeleteCategory(page, name) {
  await page.goto('/dashboard/categories');
  await press(page, 'Add category');
  await page.getByRole('dialog').getByLabel('Name').fill(name);
  await press(page.getByRole('dialog'), 'Add category');
  await press(page, `Delete ${name}`);
  await press(page.getByRole('alertdialog'), 'Delete category');
  await expect(row(page, name)).toHaveCount(0);
}

const history = (type, id) => `/dashboard/audit-log?entityType=${type}&entityId=${id}`;

// One entry for each step, one for the payment, and all of them by the operator.
async function checkHistory(page, id, statuses, payment) {
  await page.goto(history('Order', id));
  await expect(page.getByText(`${statuses.length} entries`, { exact: true })).toBeVisible();
  const entries = main(page).getByRole('listitem');
  await expect(entries.filter({ hasText: 'Order operator' })).toHaveCount(statuses.length);
  await expect(entries.filter({ hasText: 'Payment changed' })).toContainText(payment);
  for (const [index, to] of statuses.slice(1).entries()) {
    const step = new RegExp(`${statuses[index]}\\s*to\\s*${to}`);
    await expect(entries.filter({ hasText: step })).toHaveCount(1);
  }
}

// The last two changes of the stock: sold in this order, then back.
async function checkStockIsBack(page, apiUrl, orderId) {
  const { data } = (await ask(page, apiUrl, 'GET', `/admin/orders/${orderId}`)).body;
  const [{ variantId, quantity }] = data.order.items;
  const query = `entityType=Variant&entityId=${variantId}&limit=100`;
  const { body } = await ask(page, apiUrl, 'GET', `/admin/audit-logs?${query}`);
  const own = body.data.auditLogs.filter(({ meta }) => meta?.orderId === orderId);
  const changes = own.map(({ reason, meta }) => `${reason} ${meta.change}`).sort();
  expect(changes).toEqual([`order_cancelled ${quantity}`, `order_placed -${quantity}`]);
  await page.goto(history('Variant', variantId));
  await expect(page.getByText('The order was cancelled').first()).toBeVisible();
}

// `prepare` gets every browser context before it opens a page.
export async function checkRealApi({ browser, webUrl, apiUrl, admin, prepare, log = console.log }) {
  const run = Date.now().toString(36).toUpperCase();
  const password = crypto.randomUUID();
  const emailOf = (who) => `check.${who}.${run.toLowerCase()}@example.com`;
  const coupon = `CHECK${run}`;
  const reason = 'The last one has a torn seam';
  const pages = {};
  const open = async (who) => {
    const context = await browser.newContext({ baseURL: webUrl });
    context.setDefaultTimeout(15_000);
    await prepare?.(context);
    pages[who] = await context.newPage();
    return pages[who];
  };
  const [customer, boss, operator, catalog] = [
    await open('customer'),
    await open('admin'),
    await open('operator'),
    await open('catalog'),
  ];
  const staff = [
    { name: 'Check Operator', email: emailOf('orders'), role: 'order_operator', password },
    { name: 'Check Catalog', email: emailOf('catalog'), role: 'catalog_manager', password },
  ];
  const left = { staff: [], coupon: null };

  try {
    // First and alone: with a wrong login, nothing is left behind.
    await logIn(boss, admin.email, admin.password);
    if (!(await boss.getByText('Your role is admin.').isVisible())) {
      throw new Error(`${admin.email} is not an admin.`);
    }

    const [products] = await Promise.all([
      registerCustomer(customer, { email: emailOf('customer'), password }).then(() =>
        findVariants(customer, apiUrl, 2),
      ),
      (async () => {
        for (const person of staff) {
          await addStaff(boss, person);
          left.staff.push(person);
        }
        await addCoupon(boss, coupon);
        left.coupon = coupon;
      })(),
    ]);
    log('ok  the admin adds two staff accounts and a coupon; a customer registers');

    const paidId = await placeOrder(customer, products[0]);
    const cancelledId = await placeOrder(customer, products[1], { coupon });
    await boss.goto('/dashboard/coupons');
    await expect(row(boss, coupon)).toContainText('Used 1 time,');
    log('ok  two orders are placed, one with the coupon');

    const [paidText] = await Promise.all([
      (async () => {
        await logIn(operator, staff[0].email, password);
        const text = await deliverAndConfirmCash(operator, paidId);
        log('ok  an order goes from placed to paid; a late tab is told twice');
        await cancelFromPacking(operator, cancelledId, reason);
        log('ok  an order is cancelled from packing, with a reason');
        await checkRole(operator, apiUrl, 'order_operator', ORDERS);
        log('ok  the order operator has only their own sections and requests');
        return text;
      })(),
      (async () => {
        await logIn(catalog, staff[1].email, password);
        await addAndDeleteCategory(catalog, `Check ${run}`);
        await checkRole(catalog, apiUrl, 'catalog_manager', CATALOG);
        log('ok  the catalog manager has only their own sections and requests');
      })(),
    ]);

    await returnAndRefund({ customer, operator }, paidId, run);
    log('ok  a return is refused with a reason, asked again and refunded');

    await customer.goto(`/account/orders/${paidId}`);
    await expect(customer.getByText(paidText)).toBeVisible();
    await customer.goto(`/account/orders/${cancelledId}`);
    await expect(customer.getByText(`We cancelled it. Reason: ${reason}`)).toBeVisible();
    log(`ok  the customer sees "${paidText}" and the reason`);

    const packed = ['Awaiting confirmation', 'Confirmed', 'Being prepared'];
    await checkHistory(boss, paidId, [...packed, 'Out for delivery', 'Delivered'], 'Paid');
    await checkHistory(boss, cancelledId, [...packed, 'Cancelled'], 'Nothing to pay');
    await checkStockIsBack(boss, apiUrl, cancelledId);
    await checkReturnHistory(boss, apiUrl, paidId);
    await checkLists(boss, apiUrl, paidId, staff[0].email);
    await boss.goto('/dashboard/coupons');
    await expect(row(boss, coupon)).toContainText('Used 0 times');
    log('ok  the audit log has the orders and returns; stock and coupon use are back');
    await checkRole(boss, apiUrl, 'admin', [...CATALOG, ...ORDERS, ...ADMIN_ONLY]);
    log('ok  the admin opens every section, and no customer page');
  } catch (error) {
    for (const [who, page] of Object.entries(pages)) {
      const file = path.join(tmpdir(), `check-real-${run}-${who}.png`);
      await page.screenshot({ path: file, fullPage: true }).catch(() => {});
      log(`    ${who} was on ${page.url()}, see ${file}`);
    }
    throw error;
  } finally {
    if (left.coupon) {
      await boss.goto('/dashboard/coupons');
      await press(boss, `Stop ${coupon}`);
      await press(boss.getByRole('alertdialog'), 'Stop coupon');
      await expect(row(boss, coupon)).toContainText('Stopped');
    }
    for (const { name, email } of left.staff) {
      await boss.goto(`/dashboard/staff?email=${encodeURIComponent(email)}`);
      await press(boss, `Deactivate ${name}`);
      await press(boss.getByRole('alertdialog'), 'Deactivate');
      await expect(row(boss, email)).toContainText('Deactivated');
    }
    await Promise.all(Object.values(pages).map((page) => page.context().close()));
  }
}

if (import.meta.main) {
  try {
    process.loadEnvFile('.env.local');
  } catch {
    // No such file: the environment or the default is used.
  }
  const apiUrl = (process.env.VITE_API_URL || 'http://localhost:3000/api/v1').replace(/\/+$/, '');
  const webUrl = 'http://localhost:5173';
  const isUp = (url) => fetch(url).then(Boolean, () => false);
  let browser;
  try {
    if (!(await isUp(webUrl))) throw new Error('Start the frontend first: npm run dev');
    if (!(await isUp(`${apiUrl}/health`))) throw new Error(`No answer from ${apiUrl}.`);
    console.log(`Checking ${webUrl} on ${apiUrl}. Log in as an admin.`);
    const admin = await askCredentials();
    browser = await chromium.launch({ channel: 'chrome' });
    await checkRealApi({ browser, webUrl, apiUrl, admin });
    console.log('Done. Everything works on the real API.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await browser?.close();
  }
}
