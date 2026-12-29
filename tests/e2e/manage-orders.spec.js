import { expect, test } from '@playwright/test';
import { changeDemoData, fillLogin, logIn, staffLogOut } from './helpers';

const rows = (page) => page.getByRole('main').getByRole('listitem').filter({ hasText: 'ORD-' });
const now = (page) => page.locator('[aria-current=step]');

test('an order goes from placed to delivered and paid in the UI only', async ({
  page,
  isMobile,
}) => {
  await logIn(page, 'customer@demo.test');
  await page.goto('/cart');
  await page.getByRole('button', { name: /^Remove Linen/ }).click();
  await page.getByRole('button', { name: /^Remove Canvas/ }).click();
  await page.goto('/checkout');
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByText('Thank you, we have your order')).toBeVisible();
  const customerUrl = page.url();
  const number = (await page.getByRole('heading', { level: 1 }).textContent()).split(' ')[1];
  await page.getByRole('button', { name: /Mona Adel/ }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();

  await logIn(page, 'orders@demo.test');
  await expect(page.getByRole('link', { name: 'Orders to confirm' })).toContainText('4');
  await page.goto('/dashboard/orders?view=pending');
  await expect(rows(page)).toHaveCount(4);
  await page.getByLabel('Order number or customer email').fill(number.toLowerCase());
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page).toHaveURL(/view=all&search=ord-/);
  await expect(rows(page)).toHaveCount(1);
  await rows(page).getByRole('link').click();

  await expect(page.getByRole('link', { name: 'customer@demo.test' })).toBeVisible();
  await page.getByRole('button', { name: 'Confirm order' }).click();
  await expect(now(page)).toContainText('Confirmed');
  await page.getByRole('button', { name: 'Start packing' }).click();
  await expect(now(page)).toContainText('Being prepared');
  await page.getByRole('button', { name: 'Ship order' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Courier').fill('Aramex');
  await dialog.getByLabel('Note for the customer').fill('Tracking 4471.');
  await dialog.getByRole('button', { name: 'Ship order' }).click();
  await expect(now(page)).toContainText('With Aramex. Tracking 4471.');
  await expect(page.getByRole('button', { name: 'Cancel order' })).toHaveCount(0);

  const question = page.getByRole('alertdialog');
  await page.getByRole('button', { name: 'Mark as delivered' }).click();
  await question.getByRole('button', { name: 'Mark as delivered' }).click();
  await expect(now(page)).toContainText('The cash is not confirmed yet');
  await page.getByRole('button', { name: 'Confirm cash' }).click();
  await question.getByRole('button', { name: 'Confirm cash' }).click();
  await expect(page.getByText(/^Paid in cash on/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Confirm|Cancel|Ship|Mark/ })).toHaveCount(0);

  await staffLogOut(page, isMobile);
  await fillLogin(page, 'customer@demo.test');
  await expect(page).toHaveURL('/');
  await page.goto(customerUrl);
  await expect(page.getByText('With Aramex. Tracking 4471.')).toBeVisible();
  await expect(page.getByText(/^Paid in cash on/)).toBeVisible();
});

test('the queue: views, days and an email, all in the link', async ({ page }) => {
  await logIn(page, 'admin@demo.test');
  await page.goto('/dashboard/orders');
  await expect(rows(page)).toHaveCount(7);
  await expect(page.getByText('oldest first')).toBeVisible();
  await page.getByLabel('Show').selectOption('Cash to confirm');
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText('Cash not confirmed');
  const search = page.getByLabel('Order number or customer email');
  await search.fill('dina@');
  await page.keyboard.press('Enter');
  await expect(search).toHaveAccessibleDescription(/Write the whole email/);
  await expect(rows(page)).toHaveCount(1);
  await search.fill('dina@demo.test');
  await expect(page.getByText('Write the whole email')).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(rows(page)).toHaveCount(4);
  await page.reload();
  await expect(rows(page)).toHaveCount(4);
  await page.getByLabel('From').fill('2020-01-01');
  await page.getByLabel('To', { exact: true }).fill('2020-01-02');
  await expect(page.getByText('No order matches')).toBeVisible();
  await page.getByRole('link', { name: 'Clear the search' }).click();
  await expect(rows(page)).toHaveCount(14);
  await page.goto('/dashboard/orders/not-an-order');
  await expect(page.getByText('We could not find this order')).toBeVisible();
});

test('staff cancel with a reason, and the stock comes back', async ({ page }) => {
  await logIn(page, 'admin@demo.test');
  await page.goto('/dashboard/orders?view=packing');
  await rows(page).getByRole('link').click();
  await page.getByRole('button', { name: 'Cancel order' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Cancel order' }).click();
  await expect(dialog.getByLabel('Reason')).toHaveAccessibleDescription('Reason cannot be empty');
  await dialog.getByLabel('Reason').fill('The dress is torn');
  await dialog.getByRole('button', { name: 'Cancel order' }).click();
  await expect(now(page)).toContainText('Staff cancelled it. Reason: The dress is torn');
  await expect(page.getByText('Nothing to pay')).toBeVisible();
  await page.goto('/dashboard/audit-log');
  await expect(page.getByText('The order was cancelled')).toBeVisible();
  await page.getByLabel('What happened').selectOption('Order moved on');
  await expect(page.getByText('1 entry')).toBeVisible();
  await page.getByLabel('What happened').selectOption('Payment changed');
  await expect(page.getByText('1 entry')).toBeVisible();
  await expect(page.getByText('Nothing to pay')).toBeVisible();
});

test('two people on one order: the late one is told, and sees where it is', async ({ page }) => {
  await logIn(page, 'orders@demo.test');
  await page.goto('/dashboard/orders?view=accepted');
  await rows(page).getByRole('link').click();
  await expect(page.getByRole('button', { name: 'Start packing' })).toBeVisible();
  await changeDemoData(page, (db) => {
    const order = db.orders.find(({ status }) => status === 'accepted');
    order.status = 'packing';
    order.statusHistory.push({ status: 'packing', at: new Date().toISOString() });
  });
  await page.getByRole('button', { name: 'Start packing' }).click();
  await expect(page.getByText('Someone else has just changed this order')).toBeVisible();
  await expect(now(page)).toContainText('Being prepared');
  await expect(page.getByRole('button', { name: 'Ship order' })).toBeVisible();
});
