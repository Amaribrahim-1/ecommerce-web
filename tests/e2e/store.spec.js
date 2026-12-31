import { expect, test } from '@playwright/test';
import { changeDemoData, fillLogin } from './helpers';

const titles = (page) => page.getByRole('main').getByRole('listitem').getByRole('heading');
// The radio itself is invisible; people press its label.
const pick = (page, group, name) =>
  page.getByRole('group', { name: group }).getByText(name, { exact: true }).click();

test('a list with filters is the same in a new tab', async ({ page, context, isMobile }) => {
  await page.goto('/');
  await page.getByRole('searchbox', { name: 'Search products' }).fill('dresses');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Results for “dresses”' })).toBeVisible();
  await expect(page.getByText('8 products')).toBeVisible();

  if (isMobile) await page.getByRole('button', { name: 'Filters' }).click();
  const panel = isMobile
    ? page.getByRole('dialog', { name: 'Filters' })
    : page.getByRole('complementary', { name: 'Filters' });
  await panel.getByLabel('In stock only').click();
  await expect(panel.getByLabel('In stock only')).toBeChecked();
  // The wrong way round on purpose.
  await panel.getByLabel('From').fill('1300');
  await panel.getByLabel('To', { exact: true }).fill('900');
  await panel.getByRole('button', { name: 'Set price' }).click();
  await expect(panel.getByLabel('From')).toHaveValue('900');
  if (isMobile) await panel.getByRole('button', { name: 'Show 4 products' }).click();
  await page.getByLabel('Sort by').selectOption('Price: high to low');

  const expected = [
    'Tartan bow dress',
    'Linen column dress',
    'Pin dot midi dress',
    'Leaf print maxi dress',
  ];
  await expect(titles(page)).toHaveText(expected);
  await expect(page).toHaveURL(
    '/products?q=dresses&minPrice=900&maxPrice=1300&inStock=true&sort=-price',
  );

  const other = await context.newPage();
  await other.goto(page.url());
  await expect(titles(other)).toHaveText(expected);
  await expect(other.getByLabel('Sort by')).toHaveValue('-price');

  await page.getByRole('link', { name: 'Remove filter: EGP 900 to EGP 1,300' }).click();
  await expect(titles(page)).toHaveCount(7);
  await page.goBack();
  await expect(titles(page)).toHaveText(expected);
});

test('pages, and lists with nothing in them', async ({ page }) => {
  await page.goto('/products');
  await expect(titles(page)).toHaveCount(12);
  await page.getByRole('link', { name: 'Next' }).click();
  await expect(page).toHaveURL('/products?page=2');
  await expect(page.getByText('Page 2 of 3')).toBeVisible();
  await expect(titles(page).first()).not.toHaveText('Buffalo check flannel shirt');

  await page.goto('/products?page=99');
  await page.getByRole('link', { name: 'Go to the first page' }).click();
  await expect(titles(page)).toHaveCount(12);

  await page.goto('/products?q=umbrella');
  await expect(page.getByText('Nothing matches these filters')).toBeVisible();
  await page.goto('/products?category=hats');
  await expect(page.getByText('We do not have that category')).toBeVisible();
  await changeDemoData(page, (db) => {
    db.categories.push({ _id: 'f'.repeat(24), name: 'Scarves', slug: 'scarves', isActive: true });
  });
  await page.goto('/products?category=scarves');
  await expect(page.getByText('No products in this category yet')).toBeVisible();
  // Values the API would refuse.
  await page.goto('/products?page=x&sort=password&minPrice=-5&category=Not%20A%20Slug');
  await expect(titles(page)).toHaveCount(12);
});

test('a guest adds to cart, logs in and comes back to the same choice', async ({ page }) => {
  await page.goto('/products/buffalo-check-flannel-shirt');
  const main = page.getByRole('main');
  await expect(main.getByText('From EGP 690')).toBeVisible();

  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByText('Choose a color first.')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Red' })).toBeFocused();
  await pick(page, 'Color', 'Red');
  await expect(page.getByRole('radio', { name: 'Red' })).toBeChecked();
  await pick(page, 'Size', 'XXL');
  await expect(main.getByText('EGP 740', { exact: true })).toBeVisible();
  await expect(main.getByText('In stock', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page).toHaveURL('/login');
  await expect(page.getByText(/Log in to add “Buffalo check flannel shirt”/)).toBeVisible();
  await fillLogin(page, 'customer@demo.test');

  await expect(page).toHaveURL('/products/buffalo-check-flannel-shirt?color=red&size=xxl');
  await expect(page.getByRole('radio', { name: 'XXL' })).toBeChecked();
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByText('You have 1 of this in your cart.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Cart, 7 items' })).toBeVisible();
});

test('each size and color has its own price and stock', async ({ page }) => {
  await page.goto('/products/buffalo-check-flannel-shirt?color=red&size=m');
  const add = page.getByRole('button', { name: 'Add to cart' });
  await expect(page.getByText('Out of stock', { exact: true })).toBeVisible();
  await expect(add).toBeDisabled();

  // With the keyboard: from M to L.
  await page.getByRole('radio', { name: 'M (out of stock)' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/size=l$/);
  await expect(add).toBeEnabled();
  await expect(page.getByRole('radio', { name: 'L', exact: true })).toBeFocused();

  // Green has no XXL, so choosing it frees the color.
  await page.goto('/products/buffalo-check-flannel-shirt?color=green&size=m');
  await expect(page.getByRole('radio', { name: /XXL \(not made/ })).toBeVisible();
  await pick(page, 'Size', 'XXL');
  await expect(page).toHaveURL(/shirt\?size=xxl$/);

  await page.goto('/products/tiered-party-dress');
  await expect(add).toBeDisabled();
});

test('an unknown product and a failed load', async ({ page }) => {
  await page.goto('/products/not-a-product');
  await expect(page.getByText('We do not sell this product')).toBeVisible();
  await page.getByRole('link', { name: 'See all products' }).click();
  await expect(titles(page)).toHaveCount(12);

  await page.evaluate(() => {
    const original = window.fetch;
    window.fetch = (url, ...rest) =>
      String(url).includes('/products/')
        ? Promise.reject(new TypeError('off'))
        : original(url, ...rest);
    window.restoreFetch = () => (window.fetch = original);
  });
  await page.getByRole('link', { name: 'Coral heels' }).or(titles(page).first()).first().click();
  await expect(page.getByText('This did not load')).toBeVisible();
  await page.evaluate(() => window.restoreFetch());
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: 'Add to cart' })).toBeVisible();
});

test('a category the store removed leaves an open page', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the category menu is for wide screens');
  await page.clock.install();
  await page.goto('/products');
  const menu = page.getByRole('navigation', { name: 'Products' });
  await expect(menu.getByRole('link', { name: 'Heels' })).toBeVisible();
  await changeDemoData(page, (db) => {
    db.categories.find(({ name }) => name === 'Heels').isActive = false;
  });
  await page.clock.fastForward(11_000);
  await menu.getByRole('link', { name: 'Dresses' }).click();
  await expect(menu.getByRole('link', { name: 'Heels' })).toBeHidden();
});
