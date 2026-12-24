import { expect, test } from '@playwright/test';
import { logIn } from './helpers';

test('customers cannot open the dashboard', async ({ page }) => {
  await logIn(page, 'customer@demo.test');
  await expect(page).toHaveURL('/');
  for (const path of ['/dashboard', '/dashboard/profile']) {
    await page.goto(path);
    await expect(page.getByText('This page is for store staff')).toBeVisible();
  }
  await page.getByRole('link', { name: 'Go to the store' }).click();
  await expect(page).toHaveURL('/');
});

for (const [email, section, hidden] of [
  ['admin@demo.test', 'Audit log', null],
  ['catalog@demo.test', 'Products and stock', 'Orders'],
  ['orders@demo.test', 'Orders', 'Coupons'],
]) {
  test(`${email} lands on the dashboard, not the store`, async ({ page }) => {
    await logIn(page, email);
    await expect(page).toHaveURL('/dashboard');
    await expect(page.getByRole('heading', { name: section })).toBeVisible();
    if (hidden) await expect(page.getByRole('heading', { name: hidden })).toHaveCount(0);
    await page.goto('/account/addresses');
    await expect(page.getByText('This page is for customers')).toBeVisible();
    await page.goto('/');
    await expect(page).toHaveURL('/dashboard');
  });
}

test('staff log out to the login page', async ({ page, isMobile }) => {
  await logIn(page, 'admin@demo.test');
  if (isMobile) await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL('/login');
});

test('unknown addresses get the not-found page', async ({ page }) => {
  await page.goto('/nothing/here');
  await expect(page.getByText('We could not find that page')).toBeVisible();
});
