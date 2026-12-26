import { expect, test } from '@playwright/test';
import { changeDemoData, logIn } from './helpers';

const row = (page, text) => page.getByRole('main').getByRole('listitem').filter({ hasText: text });

test('add a coupon, stop it, start it and see its history', async ({ page }) => {
  await logIn(page, 'admin@demo.test');
  await page.goto('/dashboard/coupons');
  await expect(row(page, 'off')).toHaveCount(7);
  const dialog = page.getByRole('dialog');
  const question = page.getByRole('alertdialog');

  await page.getByRole('button', { name: 'Add coupon' }).click();
  const add = dialog.getByRole('button', { name: 'Add coupon' });
  await add.click();
  await expect(dialog.getByLabel('Code')).toHaveAccessibleDescription(/at least 3/);
  await expect(dialog.getByLabel('Percentage', { exact: true })).toHaveAccessibleDescription(
    /from 1 to 100/,
  );
  await expect(dialog.getByLabel('Last day')).toHaveAccessibleDescription('Choose the last day');

  await dialog.getByLabel('Code').fill('save10');
  await dialog.getByLabel('Percentage', { exact: true }).fill('15');
  await dialog.getByLabel('Largest discount').fill('120.50');
  await dialog.getByLabel('Last day').fill('2020-01-01');
  await expect(dialog.getByLabel('Last day')).toHaveAccessibleDescription(/before the first day/);
  await dialog.getByLabel('Last day').fill('2099-12-31');
  await add.click();
  await expect(dialog.getByLabel('Code')).toHaveAccessibleDescription(/already a coupon/);
  await dialog.getByLabel('Code').fill('spring15');
  await add.click();
  const spring = row(page, 'SPRING15');
  await expect(spring).toContainText('15% off, up to EGP 120.50');
  await expect(spring).toContainText('31 December 2099');
  await expect(spring).toContainText('Working now');

  await page.getByRole('button', { name: 'Stop SPRING15' }).click();
  await question.getByRole('button', { name: 'Stop coupon' }).click();
  await expect(spring).toContainText('Stopped');
  await page.getByLabel('Status').selectOption('Working now');
  await expect(page).toHaveURL('/dashboard/coupons?status=active');
  await expect(row(page, 'off')).toHaveCount(4);
  await expect(spring).toHaveCount(0);
  await page.getByLabel('Status').selectOption('Expired');
  await expect(row(page, 'SUMMER')).toBeVisible();
  await page.getByLabel('Status').selectOption('All coupons');
  await page.getByRole('button', { name: 'Start SPRING15' }).click();
  await question.getByRole('button', { name: 'Start coupon' }).click();
  await expect(spring).toContainText('Working now');

  await page.getByRole('link', { name: 'History of SPRING15' }).click();
  await expect(page.getByText('3 entries')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Remove filter: Only SPRING15' })).toBeVisible();
});

test('a used coupon keeps its offer, and a limit cannot go below its uses', async ({ page }) => {
  await logIn(page, 'admin@demo.test');
  await page.goto('/dashboard/coupons');
  const dialog = page.getByRole('dialog');

  // The coupon is used while the form is open.
  await page.getByRole('button', { name: 'Edit WELCOME50' }).click();
  await dialog.getByLabel('Amount').fill('60');
  await changeDemoData(page, (db) => {
    db.coupons.find(({ code }) => code === 'WELCOME50').usedCount = 2;
  });
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog.getByRole('alert').first()).toContainText('has just used this coupon');
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  await page.getByRole('button', { name: 'Edit WELCOME50' }).click();
  await expect(dialog.getByText('Customers have used it')).toBeVisible();
  await expect(dialog.getByLabel('Amount')).toHaveCount(0);
  const limit = dialog.getByLabel('How many times it can be used');
  await limit.fill('1');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(limit).toHaveAccessibleDescription('It is already used 2 times');
  await limit.fill('50');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(row(page, 'WELCOME50')).toContainText('Used 2 of 50 times');
});
