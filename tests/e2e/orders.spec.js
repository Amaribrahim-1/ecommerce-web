import { expect, test } from '@playwright/test';
import { changeDemoData, logIn, register } from './helpers';

const rows = (page) => page.getByRole('main').getByRole('listitem').filter({ hasText: 'ORD-' });

test('the list, its filter in the URL, and an order that belongs to someone else', async ({
  page,
}) => {
  await logIn(page, 'customer@demo.test');
  await page.getByRole('button', { name: /Mona Adel/ }).click();
  await page.getByRole('menuitem', { name: 'Orders' }).click();
  await expect(rows(page)).toHaveCount(7);
  await page.getByLabel('Status').selectOption('Cancelled');
  await expect(page).toHaveURL('/account/orders?status=cancelled');
  await expect(rows(page)).toHaveCount(2);
  await page.reload();
  await expect(rows(page)).toHaveCount(2);
  await rows(page).last().getByRole('link').click();
  await expect(page.getByText(/^You cancelled it|^We cancelled it/)).toBeVisible();
  const orderUrl = page.url();

  await page.goto('/account/orders/not-an-order');
  await expect(page.getByText('We could not find this order')).toBeVisible();

  await page.goto('/');
  await page.getByRole('button', { name: /Mona Adel/ }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await register(page);
  await page.goto('/account/orders');
  await expect(page.getByText('No orders yet')).toBeVisible();
  await page.goto(orderUrl);
  await expect(page.getByText('We could not find this order')).toBeVisible();
});

test('the timeline follows the store, and cancelling ends when packing starts', async ({
  page,
}) => {
  await logIn(page, 'customer@demo.test');
  await page.goto('/account/orders?status=accepted');
  await rows(page).getByRole('link').click();
  const now = page.locator('[aria-current=step]');
  await expect(now).toContainText('Confirmed');

  // The store starts packing while the question is open.
  await page.getByRole('button', { name: 'Cancel order' }).click();
  await changeDemoData(page, (db) => {
    const order = db.orders.find(({ status }) => status === 'accepted');
    order.status = 'packing';
    order.statusHistory.push({ status: 'packing', at: new Date().toISOString() });
  });
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel order' }).click();
  await expect(page.getByText('it can no longer be cancelled')).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(now).toContainText('Being prepared');
  await expect(page.getByRole('button', { name: 'Cancel order' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(now).toContainText('Out for delivery');
  await expect(now).toContainText('ready in cash for the courier');
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(now).toContainText('Delivered');
  await expect(page.getByRole('button', { name: 'Next step' })).toHaveCount(0);
});

test('a failed load offers a retry', async ({ page }) => {
  await logIn(page, 'customer@demo.test');
  await expect(page.getByRole('button', { name: /Mona Adel/ })).toBeVisible();
  await page.evaluate(() => {
    const original = window.fetch;
    window.fetch = (url, ...rest) =>
      String(url).includes('orders')
        ? Promise.reject(new TypeError('off'))
        : original(url, ...rest);
    window.restoreFetch = () => (window.fetch = original);
  });
  await page.getByRole('button', { name: /Mona Adel/ }).click();
  await page.getByRole('menuitem', { name: 'Orders' }).click();
  await expect(page.getByText('This did not load')).toBeVisible();
  await page.evaluate(() => window.restoreFetch());
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(rows(page)).toHaveCount(7);
});
