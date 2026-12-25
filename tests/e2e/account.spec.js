import { expect, test } from '@playwright/test';
import { DEMO_PASSWORD, logIn, register } from './helpers';

test('a new customer stays logged in after a reload and edits the profile', async ({ page }) => {
  await register(page);
  await expect(page).toHaveURL('/');
  await page.reload();
  await page.getByRole('button', { name: /Nour Samir/ }).click();
  await page.getByRole('menuitem', { name: 'Profile' }).click();

  const save = page.getByRole('button', { name: 'Save profile' });
  await expect(save).toBeDisabled();
  await page.getByLabel('Mobile number').fill('123');
  await save.click();
  await expect(page.getByText('Phone must be an Egyptian mobile number')).toBeVisible();
  await page.getByLabel('Mobile number').fill('01511112222');
  await page.getByLabel('Full name').fill('Nour S. Samir');
  await save.click();
  await expect(page.getByText('Profile saved')).toBeVisible();
  await expect(page.getByRole('button', { name: /Nour S\. Samir/ })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Mobile number')).toHaveValue('01511112222');
});

test('addresses: empty state, add, edit, default, delete', async ({ page }) => {
  await register(page);
  await page.goto('/account/addresses');
  await expect(page.getByText('No addresses yet')).toBeVisible();

  const add = async (label) => {
    await page.getByRole('button', { name: 'Add address' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByLabel('Recipient', { exact: true })).toHaveValue('Nour Samir');
    await dialog.getByLabel('Name this address').fill(label);
    await dialog.getByLabel('Governorate').selectOption('giza');
    await dialog.getByLabel('City or area').fill('Dokki');
    await dialog.getByLabel('Street').fill('Tahrir Street');
    await dialog.getByLabel('Building').fill('7');
    await dialog.getByLabel(/Floor and apartment/).fill('Flat 2');
    await dialog.getByRole('button', { name: 'Add address' }).click();
    await expect(dialog).toBeHidden();
  };

  await page.getByRole('button', { name: 'Add address' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Add address' }).click();
  await expect(page.getByText('Choose a governorate')).toBeVisible();
  await expect(page.getByText('Street cannot be empty')).toBeVisible();
  await page.keyboard.press('Escape');

  await add('Home');
  await add('Work');
  const card = (name) =>
    page.getByRole('listitem').filter({ has: page.getByRole('heading', { name, exact: true }) });
  await expect(card('Home').getByText('Default', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Make Work the default' }).click();
  await expect(card('Work').getByText('Default', { exact: true })).toBeVisible();
  await expect(card('Home').getByText('Default', { exact: true })).toBeHidden();

  // Emptying an optional field removes the saved value.
  await page.getByRole('button', { name: 'Edit Home' }).click();
  await page
    .getByRole('dialog')
    .getByLabel(/Floor and apartment/)
    .fill('');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(card('Home').getByText('Flat 2')).toBeHidden();

  // Deleting the default moves it to the remaining one.
  await page.getByRole('button', { name: 'Delete Work' }).click();
  await page.getByRole('button', { name: 'Delete address' }).click();
  await expect(card('Work')).toHaveCount(0);
  await expect(card('Home').getByText('Default', { exact: true })).toBeVisible();
});

test('changing the password keeps this session and replaces the token', async ({ page }) => {
  await logIn(page, 'customer@demo.test');
  const token = () => page.evaluate(() => JSON.parse(localStorage['dukkan.demo-session']).token);
  const oldToken = await token();

  await page.goto('/account/password');
  const fill = async (current, next) => {
    await page.getByLabel('Current password', { exact: true }).fill(current);
    await page.getByLabel('New password', { exact: true }).fill(next);
    await page.getByLabel('New password again', { exact: true }).fill(next);
    await page.getByRole('button', { name: 'Change password' }).click();
  };
  await fill('wrong-password', 'second-password');
  const current = page.getByLabel('Current password', { exact: true });
  await expect(current).toHaveAccessibleDescription('Current password is incorrect');
  await expect(current).toBeFocused();

  await fill(DEMO_PASSWORD, 'second-password');
  await expect(page.getByText('Password changed.')).toBeVisible();
  expect(await token()).not.toBe(oldToken);
  await page.goto('/account/addresses');
  await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible();
});

test('a failed load offers a retry', async ({ page }) => {
  await logIn(page, 'customer@demo.test');
  await expect(page.getByRole('button', { name: /Mona Adel/ })).toBeVisible();
  await page.evaluate(() => {
    const original = window.fetch;
    window.fetch = (url, ...rest) =>
      String(url).includes('addresses')
        ? Promise.reject(new TypeError('off'))
        : original(url, ...rest);
    window.restoreFetch = () => (window.fetch = original);
  });
  await page.getByRole('button', { name: /Mona Adel/ }).click();
  await page.getByRole('menuitem', { name: 'Addresses' }).click();
  await expect(page.getByText('This did not load')).toBeVisible();
  await page.evaluate(() => window.restoreFetch());
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible();
});
