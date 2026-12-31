import { expect, test } from '@playwright/test';
import { changeDemoData, holdChanges, logIn, register } from './helpers';

const COTTON_SHIRT = 'DKN-CHK-BLUE-M';

// Mona's cart with only the line that can be ordered: 2 shirts, EGP 1,240.
async function openCheckout(page) {
  await logIn(page, 'customer@demo.test');
  await changeDemoData(
    page,
    (db, sku) => {
      const { _id } = db.products.flatMap(({ variants }) => variants).find((it) => it.sku === sku);
      for (const lines of Object.values(db.carts)) {
        lines.splice(0, lines.length, ...lines.filter(({ variantId }) => variantId === _id));
      }
    },
    COTTON_SHIRT,
  );
  await page.goto('/checkout');
  await expect(summaryOf(page).getByText('EGP 1,290', { exact: true })).toBeVisible();
}

const summaryOf = (page) => page.getByRole('region', { name: 'Your order' });
const stockOf = (page) =>
  page.evaluate((sku) => {
    const db = JSON.parse(localStorage['dukkan.demo-db']);
    return db.products.flatMap(({ variants }) => variants).find((it) => it.sku === sku).stock;
  }, COTTON_SHIRT);

test('from the cart to an order, then cancel it', async ({ page }) => {
  await logIn(page, 'customer@demo.test');
  await page.goto('/cart');
  await expect(page.getByText('To check out, fix or remove the items')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Check out' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Remove Linen column dress' }).click();
  await page.getByRole('button', { name: 'Remove Canvas beach tote' }).click();
  await page.getByRole('link', { name: 'Check out' }).click();

  const summary = summaryOf(page);
  await expect(page.getByRole('radio', { name: /Home/ })).toBeChecked();
  await expect(summary.getByText('EGP 50', { exact: true })).toBeVisible();
  await page.getByLabel('Coupon code').fill('save10');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText('SAVE10 is applied: 10% off')).toBeVisible();
  await expect(summary.getByText('− EGP 124')).toBeVisible();

  const before = await stockOf(page);
  await summary.getByRole('button', { name: 'Place order, EGP 1,166' }).click();
  await expect(page).toHaveURL(/\/account\/orders\/[0-9a-f]{24}$/);
  await expect(page.getByText('Thank you, we have your order')).toBeVisible();
  await expect(page.getByText('Discount, SAVE10')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Cart', exact: true })).toBeVisible();
  expect(await stockOf(page)).toBe(before - 2);

  await page.getByRole('button', { name: 'Cancel order' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/Why are you cancelling/).fill('Wrong size');
  await dialog.getByRole('button', { name: 'Cancel order' }).click();
  await expect(page.getByText('You cancelled it. Reason: Wrong size')).toBeVisible();
  await expect(page.getByText('Nothing to pay.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel order' })).toHaveCount(0);
  expect(await stockOf(page)).toBe(before);
});

test('a changed total is shown and needs a second yes', async ({ page }) => {
  await openCheckout(page);
  const summary = summaryOf(page);
  await changeDemoData(
    page,
    (db, sku) => {
      db.products.flatMap(({ variants }) => variants).find((it) => it.sku === sku).price = 65000;
      db.shippingZones.find((zone) => zone.governorates.includes('cairo')).fee = 7500;
    },
    COTTON_SHIRT,
  );
  await summary.getByRole('button', { name: 'Place order, EGP 1,290' }).click();
  const alert = summary.getByRole('alert');
  await expect(alert).toContainText('The total changed from EGP 1,290 to EGP 1,375.');
  await expect(alert.getByRole('listitem')).toHaveText([
    'Small check cotton shirt, Blue, Size M: EGP 620 → EGP 650 each',
    'Delivery: EGP 50 → EGP 75',
  ]);
  await expect(page).toHaveURL('/checkout');
  await summary.getByRole('button', { name: 'Accept and order, EGP 1,375' }).click();
  await expect(page.getByText('You pay EGP 1,375 in cash')).toBeVisible();
});

test('every coupon refusal has its own message and leaves the total alone', async ({ page }) => {
  await openCheckout(page);
  const code = page.getByLabel('Coupon code');
  const apply = page.getByRole('button', { name: 'Apply' });
  await apply.click();
  await expect(code).toHaveAccessibleDescription('Write the code first.');
  for (const [text, message] of [
    ['NOPE', /no coupon with this code/],
    ['BIG200', /items worth EGP 5,000 or more/],
    ['SUMMER', /has expired/],
    ['SOON', /has not started/],
    ['FIRST100', /used up/],
    ['STOPPED', /been stopped/],
  ]) {
    await code.fill(text);
    await apply.click();
    await expect(code).toHaveAccessibleDescription(message);
  }
  await expect(summaryOf(page).getByRole('button', { name: /EGP 1,290/ })).toBeEnabled();

  // A code that stops working after it was applied.
  await code.fill('WELCOME50');
  await apply.click();
  await expect(page.getByText('WELCOME50 is applied: EGP 50 off')).toBeVisible();
  await changeDemoData(page, (db) => {
    db.coupons.find((coupon) => coupon.code === 'WELCOME50').isActive = false;
  });
  await summaryOf(page)
    .getByRole('button', { name: /Place order/ })
    .click();
  await expect(page.getByText(/This coupon has been stopped\. Remove it/)).toBeVisible();
  await page.getByRole('button', { name: 'Remove coupon' }).click();
  await expect(summaryOf(page).getByRole('button', { name: /EGP 1,290/ })).toBeEnabled();
});

test('a place without delivery, and an address added on the way', async ({ page }) => {
  await register(page);
  await page.goto('/checkout');
  await expect(page.getByRole('heading', { name: 'Your cart is empty' })).toBeVisible();
  await page.goto('/products/small-check-cotton-shirt?color=blue&size=m');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  // Said once the server has it: leaving the page before would drop the request.
  await expect(page.getByText('Added to your cart')).toBeVisible();
  await page.goto('/checkout');
  await expect(page.getByText('Add an address to see the total.')).toBeVisible();

  const add = async (label, governorate) => {
    await page.getByRole('button', { name: 'Add address' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Name this address').fill(label);
    await dialog.getByLabel('Governorate').selectOption(governorate);
    await expect(dialog.getByLabel('Governorate')).toHaveAccessibleDescription(
      governorate === 'aswan' ? /do not deliver there yet/ : /Delivery there costs EGP/,
    );
    await dialog.getByLabel('City or area').fill('Centre');
    await dialog.getByLabel('Street').fill('Station Street');
    await dialog.getByLabel('Building').fill('3');
    await dialog.getByRole('button', { name: 'Add address' }).click();
    await expect(dialog).toBeHidden();
  };
  await add('Family house', 'aswan');
  await expect(page.getByText('We do not deliver to Aswan yet.')).toBeVisible();
  await expect(page.getByRole('radio', { name: /Family house/ })).toHaveAccessibleName(
    /No delivery here yet/,
  );
  await expect(page.getByRole('button', { name: /Place order/ })).toHaveCount(0);
  await add('Flat', 'alexandria');
  await expect(page.getByRole('radio', { name: /Flat/ })).toBeChecked();
  await expect(page.getByText('We do not deliver to Aswan yet.')).toBeHidden();
  await summaryOf(page).getByRole('button', { name: 'Place order, EGP 685' }).click();
  await expect(page.getByText('Thank you, we have your order')).toBeVisible();
});

test('short stock names the item and leads to the cart', async ({ page }) => {
  await openCheckout(page);
  await changeDemoData(
    page,
    (db, sku) => {
      db.products.flatMap(({ variants }) => variants).find((it) => it.sku === sku).stock = 1;
    },
    COTTON_SHIRT,
  );
  const summary = summaryOf(page);
  await summary.getByRole('button', { name: /Place order/ }).click();
  await expect(summary.getByText('Small check cotton shirt, Blue, Size M')).toBeVisible();
  await expect(summary.getByText('Only 1 left. You asked for 2.')).toBeVisible();
  await summary.getByRole('link', { name: 'Fix it in your cart' }).click();
  await page.getByRole('button', { name: /Take 1/ }).click();
  await page.getByRole('link', { name: 'Check out' }).click();
  await expect(summary.getByRole('button', { name: 'Place order, EGP 670' })).toBeEnabled();
});

test('no answer: the order may exist, so the page says to look first', async ({ page }) => {
  await openCheckout(page);
  // The order is placed, but its answer is lost on the way back.
  await page.evaluate(() => {
    const original = window.fetch;
    window.fetch = async (url, ...rest) => {
      const response = await original(url, ...rest);
      if (new URL(url).pathname.endsWith('/orders') && rest[0]?.method === 'POST') {
        throw new TypeError('connection lost');
      }
      return response;
    };
  });
  await summaryOf(page)
    .getByRole('button', { name: /Place order/ })
    .click();
  await expect(page.getByText('your order may have been placed')).toBeVisible();
  await page.getByRole('link', { name: 'See your orders' }).click();
  await expect(page.getByText('8 orders', { exact: true })).toBeVisible();
});

test('checkout shows the cart while the total is on its way', async ({ page }) => {
  await openCheckout(page);
  await page.getByRole('link', { name: 'Back to your cart' }).click();
  const quantity = page.getByLabel('Quantity of Small check cotton shirt, Blue, Size M');
  await expect(quantity).toBeVisible();

  // The quote has to wait for the change, or it would price the old cart.
  await holdChanges(page, '/cart');
  await quantity.selectOption('3');
  await page.getByRole('link', { name: 'Check out' }).click();
  const summary = summaryOf(page);
  await expect(summary.getByText('Working out delivery and the total…')).toBeVisible();
  await expect(page.getByRole('radio', { name: /Home/ })).toBeChecked();
  await expect(summary.getByRole('button', { name: /Place order/ })).toHaveCount(0);

  await page.evaluate(() => window.release());
  await expect(summary.getByRole('button', { name: 'Place order, EGP 1,910' })).toBeEnabled();
});
