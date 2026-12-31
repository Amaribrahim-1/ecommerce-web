import { expect, test } from '@playwright/test';
import { changeDemoData, fillLogin, logIn, staffLogOut } from './helpers';

const row = (page, text) => page.getByRole('main').getByRole('listitem').filter({ hasText: text });

async function openProduct(page, title, search = '') {
  await page.goto(`/dashboard/products${search}`);
  await page.getByRole('link', { name: title, exact: true }).click();
  await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
}

const setStock = async (page, { reason, units }) => {
  const dialog = page.getByRole('dialog');
  if (reason) await dialog.getByLabel('What happened?').selectOption(reason);
  await dialog.getByLabel(/how many units/i).fill(units);
  await dialog.getByRole('button', { name: /^(Set|Change) stock$/ }).click();
};

test('a new product gets its stock and is sold in the store', async ({ page, isMobile }) => {
  await logIn(page, 'catalog@demo.test');
  await page.getByRole('link', { name: 'Products and stock' }).first().click();
  await page.getByRole('link', { name: 'Add product' }).click();

  // The mistakes first.
  const submit = page.getByRole('button', { name: 'Add product' });
  await submit.click();
  await expect(page.getByText('Title must be at least 2 characters long')).toBeVisible();
  await expect(page.getByText('Choose a category', { exact: true })).toBeVisible();
  await expect(page.getByText('SKU is required')).toBeVisible();
  await expect(page.getByLabel('Title')).toBeFocused();

  await page.getByLabel('Title').fill('Wool bucket hat');
  await page.getByLabel('Category').selectOption('Bags');
  await page.getByRole('button', { name: 'Add fact' }).click();
  await page.getByLabel('Fact 1', { exact: true }).fill('Material');
  await page.getByLabel('Value').fill('Wool');
  const first = page.getByRole('group', { name: 'Variant 1' });
  await first.getByLabel('SKU').fill('hat-blk-m');
  await first.getByLabel('Units you have now').fill('4');
  await first.getByLabel(/Color/).fill('Black');
  await first.getByLabel(/Size/).fill('M');
  await first.getByLabel('Price').fill('1,250.50');
  await page.getByRole('button', { name: 'Add another size or color' }).click();
  const second = page.getByRole('group', { name: 'Variant 2' });
  await expect(second.getByLabel('SKU')).toBeFocused();
  await expect(second.getByLabel('Price')).toHaveValue('1,250.50');
  await second.getByLabel('SKU').fill('HAT-BLK-M');
  await second.getByLabel(/Size/).fill('L');
  await submit.click();
  await expect(second.getByText('Another variant above has this SKU')).toBeVisible();
  await second.getByLabel('SKU').fill('HAT-BLK-L');
  await submit.click();

  await expect(page.getByText('Wool bucket hat was added')).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\/products\/[0-9a-f]{24}$/);
  await expect(page.getByText('Customers can buy it.')).toBeVisible();
  await expect(row(page, 'HAT-BLK-M').getByText('4 units')).toBeVisible();
  await expect(row(page, 'HAT-BLK-L').getByText('0 units')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL('/dashboard/products');

  await staffLogOut(page, isMobile);
  await fillLogin(page, 'customer@demo.test');
  await page.goto('/products/wool-bucket-hat?color=black&size=m');
  await expect(page.getByRole('main').getByText('EGP 1,250.50')).toBeVisible();
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByText('You have 1 of this in your cart.')).toBeVisible();
});

test('the API refuses a title and a SKU that are taken', async ({ page }) => {
  await logIn(page, 'catalog@demo.test');
  await page.goto('/dashboard/products/new');
  const submit = page.getByRole('button', { name: 'Add product' });
  await page.getByLabel('Title').fill('Coral Heels');
  await page.getByLabel('Category').selectOption('Heels');
  await page.getByLabel('SKU').fill('DKN-TOT-SAND');
  await page.getByLabel('Price').fill('100');
  await submit.click();
  await expect(page.getByLabel('Title')).toHaveAccessibleDescription(/almost the same title/);
  await expect(page.getByLabel('Title')).toBeFocused();
  await page.getByLabel('Title').fill('Coral pumps');
  await submit.click();
  await expect(page.getByLabel('SKU')).toHaveAccessibleDescription(/already uses this SKU/);

  // Leaving asks first, and keeps the text when the answer is no.
  await page.getByRole('link', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await expect(page.getByLabel('Title')).toHaveValue('Coral pumps');
  await page.getByRole('link', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Leave the page' }).click();
  await expect(page).toHaveURL('/dashboard/products');
});

test('stock: the first units, every reason and its limits', async ({ page }) => {
  await logIn(page, 'catalog@demo.test');
  await openProduct(page, 'Half-frame sunglasses');

  await page.getByRole('button', { name: 'Add variant' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('SKU').fill('DKN-HLF-BLACK');
  await dialog.getByLabel(/Color/).fill('Gold');
  await dialog.getByLabel('Price').fill('900');
  await dialog.getByRole('button', { name: 'Add variant' }).click();
  await expect(dialog.getByLabel('SKU')).toHaveAccessibleDescription(/already in use/);
  await dialog.getByLabel('SKU').fill('DKN-HLF-GOLD');
  await dialog.getByRole('button', { name: 'Add variant' }).click();
  await expect(dialog).toBeHidden();

  const gold = row(page, 'DKN-HLF-GOLD');
  await page.getByRole('button', { name: 'Set first stock of DKN-HLF-GOLD' }).click();
  await setStock(page, { units: '0' });
  await expect(dialog.getByText('Units must be a whole number, at least 1')).toBeVisible();
  await setStock(page, { units: '5' });
  await expect(gold.getByText('5 units')).toBeVisible();

  const change = page.getByRole('button', { name: 'Change stock of DKN-HLF-GOLD' });
  await change.click();
  await setStock(page, { reason: 'damaged', units: '9' });
  await expect(dialog.getByLabel('How many units?')).toHaveAccessibleDescription(
    /not that many left/,
  );
  await dialog.getByLabel('How many units?').fill('2');
  await expect(dialog.getByText('After this: 3 units')).toBeVisible();
  await dialog.getByRole('button', { name: 'Change stock' }).click();
  await expect(gold.getByText('3 units')).toBeVisible();
  await expect(change).toBeFocused();

  await change.click();
  await dialog.getByLabel('What happened?').selectOption('correction');
  await dialog.getByLabel('The count should be').selectOption('in');
  await setStock(page, { units: '10' });
  await expect(gold.getByText('13 units')).toBeVisible();

  // Someone sells most of it while the window is open.
  await change.click();
  await changeDemoData(page, (db) => {
    const variants = db.products.flatMap((product) => product.variants);
    variants.find(({ sku }) => sku === 'DKN-HLF-GOLD').stock = 1;
  });
  await setStock(page, { reason: 'lost', units: '6' });
  await expect(dialog.getByText('Now: 1 unit')).toBeVisible();
});

test('edit a variant and the details', async ({ page }) => {
  await logIn(page, 'catalog@demo.test');
  await openProduct(page, 'Buffalo check flannel shirt');
  await page.getByRole('button', { name: 'Edit DKN-FLN-RED-S' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Price')).toHaveValue('690');
  await dialog.getByLabel(/Size/).fill('M');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog.getByLabel(/Size/)).toHaveAccessibleDescription(
    /already has a variant with this color and size/,
  );
  await dialog.getByLabel(/Size/).fill('S');
  await dialog.getByLabel('Price').fill('655.5');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(row(page, 'DKN-FLN-RED-S').getByText('EGP 655.50')).toBeVisible();

  await page.getByRole('button', { name: 'Hide DKN-FLN-RED-S' }).click();
  await expect(row(page, 'DKN-FLN-RED-S').getByText('Hidden', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Show DKN-FLN-RED-S' })).toBeVisible();

  const save = page.getByRole('button', { name: 'Save details' });
  await expect(save).toBeDisabled();
  await page.getByLabel('Title').fill('Buffalo flannel shirt');
  await page.getByLabel('Photo 1', { exact: true }).fill('not a link');
  await save.click();
  await expect(page.getByText('This must be a full link that starts with https://')).toBeVisible();
  await page.getByRole('button', { name: 'Remove photo 1' }).click();
  await save.click();
  await expect(page.getByText('Details saved')).toBeVisible();
  await expect(save).toBeDisabled();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Buffalo flannel shirt', level: 1 }),
  ).toBeVisible();
  await expect(page.getByLabel('Photo 5', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Photo 6', { exact: true })).toHaveCount(0);
});

test('a product in a hidden category can still be edited', async ({ page }) => {
  await logIn(page, 'catalog@demo.test');
  await openProduct(page, 'Ribbed wool scarf', '?page=2');
  await expect(page.getByText(/Its category, Winter scarves, is hidden/)).toBeVisible();
  await expect(page.getByLabel('Category').locator('option:checked')).toHaveText(
    'Winter scarves (hidden)',
  );
  await page.getByLabel('Title').fill('Ribbed scarf');
  await page.getByRole('button', { name: 'Save details' }).click();
  await expect(page.getByRole('heading', { name: 'Ribbed scarf', level: 1 })).toBeVisible();
});

test('a product with stock is not deleted: the page says what to do', async ({ page }) => {
  await logIn(page, 'catalog@demo.test');
  await openProduct(page, 'Half-frame sunglasses');
  const remove = page.getByRole('button', { name: 'Delete', exact: true });
  const dialog = page.getByRole('alertdialog');
  await remove.click();
  await expect(dialog.getByRole('heading')).toHaveText('"Half-frame sunglasses" still has 7 units');
  await expect(dialog.getByText('Bring its stock to 0 first')).toBeVisible();
  await dialog.getByRole('button', { name: 'Hide it instead' }).click();
  await expect(page.getByText('You hid this product.')).toBeVisible();

  await page.getByRole('button', { name: /^Change stock of/ }).click();
  await setStock(page, { reason: 'lost', units: '7' });
  await expect(row(page, 'DKN-HLF-BLACK').getByText('0 units')).toBeVisible();

  // Units arrive between opening the question and answering it.
  await remove.click();
  await changeDemoData(page, (db) => {
    const variants = db.products.flatMap((product) => product.variants);
    variants.find(({ sku }) => sku === 'DKN-HLF-BLACK').stock = 2;
  });
  await dialog.getByRole('button', { name: 'Delete product' }).click();
  await expect(dialog.getByRole('heading')).toHaveText('"Half-frame sunglasses" still has 2 units');
  await dialog.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: /^Change stock of/ }).click();
  await setStock(page, { reason: 'lost', units: '2' });
  await expect(row(page, 'DKN-HLF-BLACK').getByText('0 units')).toBeVisible();

  // The last one is in an order that can still be cancelled.
  const moveOrder = (status) =>
    changeDemoData(
      page,
      (db, value) => {
        const product = db.products.find(({ title }) => title === 'Half-frame sunglasses');
        const order = db.orders.find(({ items }) => items.length === 3);
        order.items[0].productId = product._id;
        order.status = value;
      },
      status,
    );
  await moveOrder('packing');
  await remove.click();
  await dialog.getByRole('button', { name: 'Delete product' }).click();
  await expect(dialog.getByText('It is in an order that can still be cancelled')).toBeVisible();
  await moveOrder('shipped');
  await dialog.getByRole('button', { name: 'Delete product' }).click();
  await expect(page).toHaveURL('/dashboard/products');
  await expect(page.getByText('31 products')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Half-frame sunglasses' })).toHaveCount(0);
});

test('product list: filters in the URL, pages and nothing found', async ({ page }) => {
  await logIn(page, 'catalog@demo.test');
  await page.goto('/dashboard/products?page=2');
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  await page.getByLabel('Visibility').selectOption('Hidden by staff');
  await expect(page).toHaveURL('/dashboard/products?visibility=hidden');
  await expect(page.getByText('1 product', { exact: true })).toBeVisible();
  await expect(row(page, 'Canvas beach tote')).toBeVisible();
  await page.getByLabel('Category').selectOption('Heels');
  await expect(page.getByText('Nothing matches these filters')).toBeVisible();
  await page.goBack();
  await expect(row(page, 'Canvas beach tote')).toBeVisible();

  // A part of a SKU, or of a title; the search is in the link.
  await page.goto('/dashboard/products');
  const search = page.getByLabel('Title or SKU');
  await search.fill('hlf-bl');
  await search.press('Enter');
  await expect(page).toHaveURL('/dashboard/products?q=hlf-bl');
  await expect(row(page, 'Half-frame sunglasses')).toBeVisible();
  await expect(page.getByText('1 product', { exact: true })).toBeVisible();
  await search.fill('nothing like this');
  await search.press('Enter');
  await expect(page.getByText('Nothing matches these filters')).toBeVisible();

  await page.goto('/dashboard/products?page=99&visibility=all&category=x');
  await expect(page.getByText('There is no such page')).toBeVisible();
  await page.goto('/dashboard/products/000000000000000000000000');
  await expect(page.getByText('There is no such product')).toBeVisible();
});

test('categories: add, rename, hide, show and delete', async ({ page }) => {
  await logIn(page, 'catalog@demo.test');
  await page.goto('/dashboard/categories');
  const dialog = page.getByRole('dialog');
  const question = page.getByRole('alertdialog');

  await page.getByRole('button', { name: 'Add category' }).click();
  await dialog.getByLabel('Name').fill('winter scarves');
  await dialog.getByRole('button', { name: 'Add category' }).click();
  await expect(dialog.getByLabel('Name')).toHaveAccessibleDescription(/one of the hidden/);
  await dialog.getByLabel('Name').fill('Hats');
  await dialog.getByRole('button', { name: 'Add category' }).click();
  await expect(row(page, 'Link name: hats').getByText('0 products')).toBeVisible();

  await page.getByRole('button', { name: 'Edit Hats' }).click();
  await dialog.getByLabel('Name').fill('Hats and caps');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(row(page, 'Link name: hats').getByText('Hats and caps').first()).toBeVisible();

  // An empty one can be hidden too, and found again.
  await page.getByRole('button', { name: 'Hide Hats and caps' }).click();
  await question.getByRole('button', { name: 'Hide category' }).click();
  await page.getByRole('button', { name: 'Show Hats and caps' }).click();
  await page.getByRole('button', { name: 'Delete Hats and caps' }).click();
  await question.getByRole('button', { name: 'Delete category' }).click();
  await expect(row(page, 'Link name: hats')).toHaveCount(0);

  await page.getByRole('button', { name: 'Delete Bags' }).click();
  await expect(question.getByText(/It still has 5 products/)).toBeVisible();
  await question.getByRole('button', { name: 'Hide it instead' }).click();
  await question.getByRole('button', { name: 'Hide category' }).click();
  await page.getByRole('button', { name: 'Show Bags' }).click();
  await expect(page.getByRole('button', { name: 'Hide Bags' })).toBeVisible();
});

test('a failed load offers a retry, and an empty store says what to do', async ({ page }) => {
  await logIn(page, 'catalog@demo.test');
  await page.evaluate(() => {
    const original = window.fetch;
    window.fetch = (url, ...rest) =>
      String(url).includes('/admin/products')
        ? Promise.reject(new TypeError('off'))
        : original(url, ...rest);
    window.restoreFetch = () => (window.fetch = original);
  });
  await page.getByRole('main').getByRole('link', { name: 'Products and stock' }).click();
  await expect(page.getByText('This did not load')).toBeVisible();
  await page.evaluate(() => window.restoreFetch());
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(row(page, 'Buffalo check flannel shirt')).toBeVisible();

  await changeDemoData(page, (db) => {
    db.products = [];
    db.categories = [];
  });
  await page.goto('/dashboard/products');
  await expect(page.getByText('No products yet')).toBeVisible();
  await page.goto('/dashboard/categories');
  await expect(page.getByText('No categories in the store')).toBeVisible();
  await page.goto('/dashboard/products/new');
  await expect(page.getByText('Add a category first.')).toBeVisible();
});
