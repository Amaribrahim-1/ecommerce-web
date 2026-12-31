import { expect, test } from '@playwright/test';
import { changeDemoData, fillLogin, holdChanges, logIn, register } from './helpers';

test('lines with a problem say why, stay out of the subtotal and can be fixed', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Cart' }).click();
  await expect(page.getByText('Log in to see your cart.')).toBeVisible();
  await fillLogin(page, 'customer@demo.test');
  await expect(page).toHaveURL('/cart');

  const problems = page.getByRole('region', { name: 'Not in your total' });
  const good = page.getByRole('region', { name: 'Items in your cart' });
  const summary = page.getByRole('region', { name: 'Summary' });
  await expect(problems.getByRole('listitem')).toHaveCount(2);
  await expect(problems.getByText('Only 1 left. You asked for 3.')).toBeVisible();
  await expect(problems.getByText('No longer sold.')).toBeVisible();
  await expect(summary.getByText('Subtotal, 2 items')).toBeVisible();
  await expect(summary.getByText('EGP 1,240')).toBeVisible();

  await problems.getByRole('button', { name: /Take 1/ }).click();
  await expect(good.getByRole('heading', { name: 'Linen column dress' })).toBeVisible();
  await expect(summary.getByText('EGP 2,390')).toBeVisible();

  await problems.getByRole('button', { name: 'Remove Canvas beach tote' }).click();
  await expect(problems).toBeHidden();
  await expect(page.locator('#main')).toBeFocused();
  await expect(summary.getByText('Subtotal, 3 items')).toBeVisible();

  // Back to the product, with the size and color of the line.
  await good.getByRole('link', { name: 'Small check cotton shirt' }).click();
  await expect(page).toHaveURL('/products/small-check-cotton-shirt?size=m&color=blue');
  await expect(page.getByText('in your cart')).toBeVisible();
});

test('change the quantity, remove, undo and empty', async ({ page }) => {
  await logIn(page, 'customer@demo.test');
  await page.goto('/cart');
  const quantity = page.getByLabel('Quantity of Small check cotton shirt, Blue, Size M');
  const summary = page.getByRole('region', { name: 'Summary' });

  await quantity.selectOption('3');
  await expect(summary.getByText('EGP 1,860')).toBeVisible();

  // Someone else buys most of the stock while this page is open.
  await page.evaluate(() => {
    const db = JSON.parse(localStorage['dukkan.demo-db']);
    const variants = db.products.flatMap((product) => product.variants);
    variants.find(({ sku }) => sku === 'DKN-CHK-BLUE-M').stock = 4;
    localStorage['dukkan.demo-db'] = JSON.stringify(db);
  });
  await quantity.selectOption('9');
  await expect(page.getByText('Only 4 left in stock')).toBeVisible();
  await expect(quantity).toHaveValue('3');

  await page.getByRole('button', { name: 'Remove Small check cotton shirt' }).click();
  await expect(quantity).toBeHidden();
  await expect(summary.getByText('EGP 0')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(quantity).toHaveValue('3');

  await page.getByRole('button', { name: 'Empty the cart' }).click();
  await page.getByRole('button', { name: 'Keep them' }).click();
  await expect(quantity).toBeVisible();
  await page.getByRole('button', { name: 'Empty the cart' }).click();
  await page.getByRole('button', { name: 'Empty cart' }).click();
  await expect(page.getByText('Your cart is empty', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Cart', exact: true })).toBeVisible();
});

test('adding stops at the stock, and a cart belongs to one account', async ({ page }) => {
  await register(page);
  await page.goto('/cart');
  await expect(page.getByRole('heading', { name: 'Your cart is empty' })).toBeVisible();

  await page.goto('/products/linen-column-dress?size=s');
  const add = page.getByRole('button', { name: 'Add to cart' });
  await add.click();
  await expect(page.getByText('You have 1 of this in your cart.')).toBeVisible();
  await add.click();
  await expect(page.getByText('Only 1 left in stock')).toBeVisible();

  await page.getByRole('button', { name: /Nour Samir/ }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page.getByRole('link', { name: 'Cart', exact: true })).toBeVisible();
  await expect(page.getByText('of this in your cart')).toBeHidden();
});

test('the cart does not wait for the server, and a lost change comes back', async ({ page }) => {
  await logIn(page, 'customer@demo.test');
  await page.goto('/cart');
  const quantity = page.getByLabel('Quantity of Small check cotton shirt, Blue, Size M');
  const summary = page.getByRole('region', { name: 'Summary' });
  await expect(quantity).toBeVisible();
  await holdChanges(page, '/cart');

  await quantity.selectOption('3');
  await expect(quantity).toHaveValue('3');
  await expect(page.getByRole('link', { name: 'Cart, 7 items' })).toBeVisible();
  await expect(page.getByText('Updating…')).toBeVisible();
  await page.evaluate(() => window.release());
  await expect(summary.getByText('EGP 1,860')).toBeVisible();
  await expect(page.getByText('Updating…')).toBeHidden();

  await page.getByRole('button', { name: 'Remove Small check cotton shirt' }).click();
  await expect(quantity).toBeHidden();
  await page.evaluate(() => window.release(false));
  await expect(page.getByText(/is still in your cart\. We cannot reach the store/)).toBeVisible();
  await expect(quantity).toHaveValue('3');

  await page.getByRole('button', { name: 'Empty the cart' }).click();
  await page.getByRole('button', { name: 'Empty cart' }).click();
  await expect(page.getByRole('heading', { name: 'Your cart is empty' })).toBeVisible();
  await expect(page.locator('#main')).toBeFocused();
  await page.evaluate(() => window.release());
  await expect(page.getByText('Your cart is empty', { exact: true })).toHaveCount(2);
});

test('a quantity is picked before adding, up to what the cart can take', async ({ page }) => {
  await register(page);
  await page.goto('/products/small-check-cotton-shirt?color=blue&size=m');
  await changeDemoData(page, (db) => {
    const variants = db.products.flatMap((product) => product.variants);
    variants.find(({ sku }) => sku === 'DKN-CHK-BLUE-M').stock = 20;
  });
  const quantity = page.getByLabel('Quantity', { exact: true });
  const add = page.getByRole('button', { name: 'Add to cart' });

  await quantity.selectOption('3');
  await add.click();
  await expect(page.getByText('You have 3 of this in your cart.')).toBeVisible();
  await expect(quantity).toHaveValue('1');
  await expect(quantity.getByRole('option')).toHaveCount(7);

  await quantity.selectOption('7');
  await add.click();
  await expect(
    page.getByText('You have 10 of this in your cart, the most you can order.'),
  ).toBeVisible();
  await expect(add).toBeDisabled();
});
