import { expect, test } from '@playwright/test';
import { fillLogin, logIn, register } from './helpers';

test('login errors: wrong password, deactivated account, too many attempts', async ({ page }) => {
  await page.goto('/login');
  await fillLogin(page, 'customer@demo.test', 'not-the-password');
  await expect(page.getByText('Invalid email or password')).toBeVisible();
  await fillLogin(page, 'closed@demo.test');
  await expect(page.getByText('Your account has been deactivated')).toBeVisible();
  for (let attempt = 0; attempt < 9; attempt += 1) {
    const answer = page.waitForResponse(/auth\/login/);
    await fillLogin(page, 'customer@demo.test', 'not-the-password');
    await answer;
    await expect(page.getByRole('button', { name: 'Log in' })).toBeEnabled();
  }
  await expect(page.getByText('Too many attempts. Please wait 15 minutes')).toBeVisible();
});

test('register shows each error under its field', async ({ page }) => {
  await page.goto('/register');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Name must be at least 2 characters long')).toBeVisible();
  await page.getByLabel('Full name').fill('Mona Adel');
  await page.getByLabel('Email', { exact: true }).fill('customer@demo.test');
  await page.getByLabel('Mobile number').fill('01012345678');
  await page.getByLabel('Password', { exact: true }).fill('long-enough');
  await page.getByLabel('Password again', { exact: true }).fill('different');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Passwords do not match')).toBeVisible();
  await page.getByLabel('Password again', { exact: true }).fill('long-enough');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByLabel('Email', { exact: true })).toHaveAccessibleDescription(
    /already has an account/,
  );
});

test('forgot and reset password', async ({ page }) => {
  const link = page.waitForEvent('console', (message) => message.text().includes('reset link'));
  await page.goto('/forgot-password');
  await page.getByLabel('Email').fill('customer@demo.test');
  await page.getByRole('button', { name: 'Send the link' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  const url = (await link).text().split('link: ')[1];

  const reset = async () => {
    await page.goto(url);
    await page.getByLabel('New password', { exact: true }).fill('brand-new-password');
    await page.getByLabel('New password again', { exact: true }).fill('brand-new-password');
    await page.getByRole('button', { name: 'Save new password' }).click();
  };
  await reset();
  await expect(page.getByText('Your password was changed')).toBeVisible();
  await fillLogin(page, 'customer@demo.test', 'brand-new-password');
  await expect(page.getByRole('button', { name: /Mona Adel/ })).toBeVisible();

  await reset();
  await expect(page.getByText('This link does not work')).toBeVisible();
  await page.goto('/reset-password?token=short');
  await expect(page.getByText('This link does not work')).toBeVisible();
});

test('a protected page asks for login, then opens', async ({ page }) => {
  await page.goto('/account/addresses');
  await expect(page).toHaveURL('/login');
  await fillLogin(page, 'customer@demo.test');
  await expect(page).toHaveURL('/account/addresses');
});

test('an ended session explains itself', async ({ page }) => {
  await logIn(page, 'customer@demo.test');
  await page.evaluate(() => {
    const session = JSON.parse(localStorage['dukkan.demo-session']);
    localStorage['dukkan.demo-session'] = JSON.stringify({ ...session, token: 'old' });
  });
  await page.goto('/account');
  await expect(page).toHaveURL('/login');
  await expect(page.getByText('Invalid token. Please log in again.')).toBeVisible();
});

test('log out leaves private pages, also in other tabs', async ({ page, context }) => {
  await register(page);
  const other = await context.newPage();
  await other.goto('/account');
  await expect(other.getByRole('heading', { name: 'Your profile' })).toBeVisible();
  await page.getByRole('button', { name: /Nour Samir/ }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page.getByRole('banner').getByRole('link', { name: 'Log in' })).toBeVisible();
  await expect(other).toHaveURL('/');
  await page.goto('/account');
  await expect(page).toHaveURL('/login');
});
