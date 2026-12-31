import { expect, test } from '@playwright/test';
import { changeDemoData, fillLogin, logIn, staffLogOut } from './helpers';

const row = (page, text) => page.getByRole('main').getByRole('listitem').filter({ hasText: text });

const CATALOG = ['categories', 'products', 'products/new', 'low-stock'];
const ORDERS = ['orders', 'returns'];
const ADMIN_ONLY = ['sales', 'coupons', 'shipping', 'staff', 'audit-log'];

for (const [email, allowed, refused] of [
  ['admin@demo.test', [...CATALOG, ...ORDERS, ...ADMIN_ONLY], []],
  ['catalog@demo.test', CATALOG, [...ORDERS, ...ADMIN_ONLY]],
  ['orders@demo.test', ORDERS, [...CATALOG, ...ADMIN_ONLY]],
]) {
  test(`${email} opens only its own sections, also by a typed address`, async ({
    page,
    isMobile,
  }) => {
    await logIn(page, email);
    const forbidden = page.getByText('Your role does not include this page');
    for (const path of refused) {
      await page.goto(`/dashboard/${path}`);
      await expect(forbidden).toBeVisible();
    }
    for (const path of allowed) {
      await page.goto(`/dashboard/${path}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(forbidden).toBeHidden();
    }
    if (isMobile) await page.getByRole('button', { name: 'Open menu' }).click();
    const menu = page.getByRole('navigation', { name: 'Dashboard' });
    // Overview, profile and password are for everyone; "products/new" has no link.
    await expect(menu.getByRole('link')).toHaveCount(
      3 + allowed.filter((path) => path !== 'products/new').length,
    );
  });
}

test('shipping zones: one active zone for each governorate', async ({ page }) => {
  await logIn(page, 'admin@demo.test');
  await page.goto('/dashboard/shipping');
  await expect(page.getByText('You do not deliver to 12 governorates')).toBeVisible();
  const dialog = page.getByRole('dialog');
  const question = page.getByRole('alertdialog');

  await page.getByRole('button', { name: 'Add zone' }).click();
  await dialog.getByRole('button', { name: 'Add zone' }).click();
  await expect(dialog.getByText('Choose at least one governorate')).toBeVisible();
  await expect(dialog.getByLabel(/^Cairo/)).toBeDisabled();
  await dialog.getByLabel('Name').fill('Upper Egypt');
  await dialog.getByLabel('Delivery fee').fill('95.50');
  await dialog.getByLabel('Aswan').check();
  await dialog.getByLabel('Red Sea').check();
  await dialog.getByRole('button', { name: 'Add zone' }).click();
  await expect(row(page, 'Upper Egypt').getByText('EGP 95.50')).toBeVisible();
  await expect(page.getByText('You do not deliver to 10 governorates')).toBeVisible();

  // Its Red Sea is in the new zone now.
  await page.getByRole('button', { name: 'Start Red Sea and Sinai' }).click();
  await question.getByRole('button', { name: 'Start delivery' }).click();
  await expect(question.getByRole('alert')).toHaveText(
    /^Red Sea is in another active zone now\. Edit one of the two/,
  );
  await question.getByRole('button', { name: 'Cancel' }).click();

  await page.getByRole('button', { name: 'Stop Upper Egypt' }).click();
  await question.getByRole('button', { name: 'Stop delivery' }).click();
  await expect(row(page, 'Upper Egypt').getByText('Stopped')).toBeVisible();
  await page.getByRole('button', { name: 'Start Red Sea and Sinai' }).click();
  await question.getByRole('button', { name: 'Start delivery' }).click();
  await expect(page.getByRole('button', { name: 'Stop Red Sea and Sinai' })).toBeVisible();

  await page.getByRole('button', { name: 'Edit Delta' }).click();
  await dialog.getByLabel('Name').fill('Alexandria');
  await dialog.getByLabel('Delivery fee').fill('0');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog.getByLabel('Name')).toHaveAccessibleDescription(/already a zone/);
  await dialog.getByLabel('Name').fill('Delta');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(row(page, 'Dakahlia').getByText('Free')).toBeVisible();

  await page.getByRole('button', { name: 'Delete Upper Egypt' }).click();
  await question.getByRole('button', { name: 'Delete zone' }).click();
  await expect(row(page, 'Upper Egypt')).toHaveCount(0);

  await changeDemoData(page, (db) => {
    db.shippingZones = [];
  });
  await page.reload();
  await expect(page.getByText('You do not deliver anywhere yet')).toBeVisible();
});

test('staff: add, change the role, deactivate', async ({ page, isMobile }) => {
  await logIn(page, 'admin@demo.test');
  await page.goto('/dashboard/staff');
  const dialog = page.getByRole('dialog');
  const question = page.getByRole('alertdialog');
  await expect(page.getByText('Only another admin can change your role')).toBeVisible();
  await expect(page.getByRole('button', { name: /Karim Fouad/ })).toHaveCount(0);

  await page.getByRole('button', { name: 'Add staff' }).click();
  const add = dialog.getByRole('button', { name: 'Add staff member' });
  await add.click();
  await expect(dialog.getByText('Choose a role')).toBeVisible();
  await dialog.getByLabel('Full name').fill('Hala Zaki');
  await dialog.getByLabel('Email').fill('customer@demo.test');
  await dialog.getByLabel('Mobile number').fill('01055556666');
  await dialog.getByLabel('Role').selectOption('order_operator');
  await dialog.getByLabel('First password', { exact: true }).fill('hala-password');
  await add.click();
  await expect(dialog.getByLabel('Email')).toHaveAccessibleDescription(/change its role/);
  await dialog.getByLabel('Email').fill('hala@demo.test');
  await add.click();
  await expect(row(page, 'hala@demo.test').getByText('Order operator')).toBeVisible();

  await page.getByRole('button', { name: 'Change role of Hala Zaki' }).click();
  await expect(dialog.getByRole('button', { name: 'Change role' })).toBeDisabled();
  await dialog.getByRole('radio', { name: /Catalog manager/ }).check();
  await dialog.getByRole('button', { name: 'Change role' }).click();
  await expect(row(page, 'hala@demo.test').getByText('Catalog manager')).toBeVisible();

  // Someone else deactivates the account first.
  await page.getByRole('button', { name: 'Deactivate Hala Zaki' }).click();
  await changeDemoData(page, (db) => {
    db.users.find(({ email }) => email === 'hala@demo.test').isActive = false;
  });
  await question.getByRole('button', { name: 'Deactivate' }).click();
  await expect(question.getByRole('alert')).toHaveText(/already deactivated/);
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(row(page, 'hala@demo.test').getByText('Deactivated')).toBeVisible();

  await staffLogOut(page, isMobile);
  await fillLogin(page, 'hala@demo.test', 'hala-password');
  await expect(page.getByText('Your account has been deactivated')).toBeVisible();
});

test('a customer is found by email and becomes staff', async ({ page }) => {
  await logIn(page, 'admin@demo.test');
  await page.goto('/dashboard/staff');
  await page.getByLabel('Role', { exact: true }).selectOption('Customers');
  await page.getByLabel('Part of an email').fill('CUSTOMER@');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page).toHaveURL(/staff\?role=customer&email=customer%40$/i);
  await page.getByRole('button', { name: 'Change role of Mona Adel' }).click();
  await page.getByRole('radio', { name: /Order operator/ }).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Change role' }).click();
  await expect(row(page, 'customer@demo.test')).toHaveCount(0);
  await page.goto('/dashboard/staff?email=customer');
  await expect(row(page, 'Mona Adel').getByText('Order operator')).toBeVisible();
});

test('the audit log shows a change, filters it and keeps the filter in the link', async ({
  page,
  context,
}) => {
  await logIn(page, 'admin@demo.test');
  await page.goto('/dashboard/products');
  await page.getByRole('link', { name: 'Half-frame sunglasses' }).click();
  await page.getByRole('button', { name: 'Edit DKN-HLF-BLACK' }).click();
  await page.getByRole('dialog').getByLabel('Price').fill('900');
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
  await expect(row(page, 'DKN-HLF-BLACK').getByText('EGP 900')).toBeVisible();

  await page.getByRole('link', { name: 'History of DKN-HLF-BLACK' }).click();
  await expect(page.getByText('1 entry')).toBeVisible();
  const entry = row(page, 'Price changed');
  await expect(entry.getByText('Karim Fouad')).toBeVisible();
  await expect(entry.getByText('EGP 850')).toBeVisible();
  await expect(entry.getByText('EGP 900')).toBeVisible();
  await expect(entry.getByText('DKN-HLF-BLACK', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Remove filter: Only DKN-HLF-BLACK' }).click();
  await expect(page.getByText('33 entries')).toBeVisible();
  await page.getByLabel('What happened').selectOption('Role changed');
  await page.getByLabel('Who did it').selectOption('Karim Fouad');
  await page.getByLabel('From').fill('2026-02-12');
  await page.getByLabel('To', { exact: true }).fill('2026-02-12');
  await expect(page.getByText('1 entry')).toBeVisible();
  await expect(row(page, 'Youssef Hany').getByText('Order operator')).toBeVisible();

  const other = await context.newPage();
  await other.goto(page.url());
  await expect(other.getByText('1 entry')).toBeVisible();
  await expect(other.getByLabel('From')).toHaveValue('2026-02-12');

  await page.getByLabel('From').fill('2026-02-13');
  await page.getByLabel('To', { exact: true }).fill('2026-02-13');
  await expect(page.getByText('No change matches these filters.')).toBeVisible();
  await page.getByRole('link', { name: 'Show everything' }).click();
  await expect(page.getByText('33 entries')).toBeVisible();
});
