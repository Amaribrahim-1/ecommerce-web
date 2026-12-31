import { expect, test } from '@playwright/test';
import { changeDemoData, fillLogin, logIn, staffLogOut } from './helpers';

const row = (page, text) => page.getByRole('main').getByRole('listitem').filter({ hasText: text });
const scarvesInStock = (page) =>
  page.evaluate(() => {
    const db = JSON.parse(localStorage['dukkan.demo-db']);
    const variants = db.products.flatMap((product) => product.variants);
    return variants.find(({ sku }) => sku === 'DKN-SCF-GREY').stock;
  });

test('a return, from the request to the refund', async ({ page, isMobile }) => {
  await logIn(page, 'customer@demo.test');
  await page.goto('/account/orders?status=delivered');
  await row(page, 'Ribbed wool scarf').getByRole('link').click();
  await page.getByRole('button', { name: 'Return items' }).click();
  const dialog = page.getByRole('dialog');
  const send = dialog.getByRole('button', { name: 'Send request' });
  await send.click();
  await expect(dialog.getByText('Choose at least one item to return')).toBeVisible();
  await expect(dialog.getByText('Reason cannot be empty')).toBeVisible();
  await dialog.getByLabel(/Ribbed wool scarf/).selectOption('1 of 2');
  await dialog.getByLabel('What is wrong with them?').fill('Wrong color');
  await send.click();
  await expect(page.getByText('We are looking at your request.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Return items' })).toHaveCount(0);
  const orderUrl = page.url();
  await page.getByRole('button', { name: /Mona Adel/ }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();

  await logIn(page, 'orders@demo.test');
  await page.goto('/dashboard/returns?status=requested');
  await expect(row(page, 'Order ORD-')).toHaveCount(2);
  await page.goto('/dashboard/returns');
  const request = row(page, 'Wrong color');
  await expect(request).toContainText('1 × Ribbed wool scarf, Grey, DKN-SCF-GREY');
  const question = page.getByRole('alertdialog');
  const take = async (step) => {
    await request.getByRole('button', { name: step }).click();
    await question.getByRole('button', { name: step }).click();
  };
  await take('Approve');
  await expect(question).toBeHidden();
  const before = await scarvesInStock(page);
  await request.getByRole('button', { name: 'Items received' }).click();
  await expect(question.getByLabel('Put the items back into stock')).toBeChecked();
  await question.getByRole('button', { name: 'Items received' }).click();
  await expect(question).toBeHidden();
  await expect(request).toContainText('The items are back in stock.');
  await expect(request).toContainText('Refund: EGP 380, without the delivery fee.');
  expect(await scarvesInStock(page)).toBe(before + 1);
  // No money goes back for an order whose cash nobody confirmed.
  await expect(request).toContainText('confirm its cash');
  await expect(request.getByRole('button', { name: 'Confirm refund' })).toHaveCount(0);
  await request.getByRole('link', { name: /Order ORD-/ }).click();
  await page.getByRole('button', { name: 'Confirm cash' }).click();
  await question.getByRole('button', { name: 'Confirm cash' }).click();
  await expect(question).toBeHidden();
  await page.goto('/dashboard/returns');
  await request.getByRole('button', { name: 'Confirm refund' }).click();
  await expect(question).toContainText('Did the customer get EGP 380?');
  await question.getByRole('button', { name: 'Confirm refund' }).click();
  await expect(question).toBeHidden();
  await expect(request).toContainText('Refunded: EGP 380');
  await expect(request.getByRole('button')).toHaveCount(0);

  // Someone else answers first.
  await row(page, 'Dina Samy').getByRole('button', { name: 'Refuse' }).click();
  const refusal = page.getByRole('dialog');
  await refusal.getByRole('button', { name: 'Refuse' }).click();
  await expect(refusal.getByText('Reason cannot be empty')).toBeVisible();
  await refusal.getByLabel('Reason').fill('The hole is from washing');
  await changeDemoData(page, (db) => {
    db.returnRequests.find(({ status }) => status === 'requested').status = 'approved';
  });
  await refusal.getByRole('button', { name: 'Refuse' }).click();
  await expect(page.getByText('Someone else has just changed this return')).toBeVisible();
  await expect(row(page, 'Dina Samy')).toContainText('Approved');

  await staffLogOut(page, isMobile);
  await fillLogin(page, 'customer@demo.test');
  await expect(page).toHaveURL('/');
  await page.goto(orderUrl);
  await expect(page.getByText('the money is returned')).toBeVisible();
  await expect(page.getByText('Refunded: EGP 380, without the delivery fee.')).toBeVisible();
});

test('damaged items come back without going into stock', async ({ page }) => {
  await logIn(page, 'orders@demo.test');
  await page.goto('/dashboard/returns');
  const request = row(page, 'Dina Samy');
  const question = page.getByRole('alertdialog');
  await request.getByRole('button', { name: 'Approve' }).click();
  await question.getByRole('button', { name: 'Approve' }).click();
  await expect(question).toBeHidden();
  const before = await scarvesInStock(page);
  await request.getByRole('button', { name: 'Items received' }).click();
  await question.getByLabel('Put the items back into stock').uncheck();
  await question.getByRole('button', { name: 'Items received' }).click();
  await expect(question).toBeHidden();
  await expect(request).toContainText('The items were not put back into stock.');
  expect(await scarvesInStock(page)).toBe(before);
});

test('a refused return says why, and the items can be asked for again', async ({
  page,
  isMobile,
}) => {
  await logIn(page, 'orders@demo.test');
  await page.goto('/dashboard/returns?status=requested');
  await row(page, 'Dina Samy').getByRole('button', { name: 'Refuse' }).click();
  const refusal = page.getByRole('dialog');
  await refusal.getByLabel('Reason').fill('The hole is from washing');
  await refusal.getByRole('button', { name: 'Refuse' }).click();
  await expect(page.getByText('The return is refused')).toBeVisible();

  await staffLogOut(page, isMobile);
  await fillLogin(page, 'dina@demo.test');
  await expect(page).toHaveURL('/');
  await page.goto('/account/orders?status=delivered');
  await row(page, 'Ribbed wool scarf').getByRole('link').click();
  await expect(page.getByText('Reason: The hole is from washing')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Return items' })).toBeVisible();
});

test('an old order cannot be returned', async ({ page }) => {
  await logIn(page, 'customer@demo.test');
  await page.goto('/account/orders?status=delivered');
  await row(page, 'Small check cotton shirt').getByRole('link').click();
  await expect(page.getByText('The time to return items of this order ended')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Return items' })).toHaveCount(0);
});

test('sales: the range is in the link, and only paid orders are money', async ({ page }) => {
  await logIn(page, 'admin@demo.test');
  await page.goto('/dashboard/sales');
  const revenue = page.getByText('Revenue', { exact: true }).locator('..');
  await expect(revenue).toContainText('From 3 orders delivered and paid.');
  const refunded = page.getByText('Refunded', { exact: true }).locator('..');
  await expect(refunded).toContainText('EGP 450');
  await expect(refunded).toContainText('Already taken off the revenue.');
  const last7 = page.getByRole('link', { name: 'Last 7 days' });
  await last7.click();
  await expect(last7).toHaveAttribute('aria-current', 'true');
  await expect(revenue).toContainText('From 1 order delivered and paid.');
  await expect(refunded).toContainText('No money was given back.');
  await page.reload();
  await expect(revenue).toContainText('From 1 order delivered and paid.');
  await page.goto('/dashboard/sales?from=2020-01-01&to=2020-01-31');
  await expect(page.getByText('No orders in these days')).toBeVisible();
});

test('low stock leads to the product', async ({ page }) => {
  await logIn(page, 'catalog@demo.test');
  await page.getByRole('link', { name: 'Variants running out' }).click();
  await expect(page.getByText('Sold out').first()).toBeVisible();
  await page.getByLabel('Show variants with').selectOption('Nothing left');
  await expect(page).toHaveURL('/dashboard/low-stock?threshold=0');
  await row(page, 'DKN-SCF-NAVY').getByRole('link').click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Ribbed wool scarf');
});
