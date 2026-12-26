import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { logIn } from './helpers';

// Every kind of page, checked against the rules that a program can check. Labels,
// focus and wording that make sense still need a person.
const PAGES = {
  guest: ['/login', '/register', '/products', '/nothing-here'],
  customer: ['/', '/cart', '/checkout', '/account', '/account/orders', '/account/addresses'],
  admin: [
    '',
    '/orders',
    '/returns',
    '/categories',
    '/products',
    '/products/new',
    '/low-stock',
    '/sales',
    '/coupons',
    '/shipping',
    '/staff',
    '/audit-log',
  ].map((path) => `/dashboard${path}`),
};

async function problems(page) {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForLoadState('networkidle');
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.map(({ id, nodes }) => `${page.url()} ${id}: ${nodes[0].target.join(' ')}`);
}

// A dialog fades in. Half transparent, its text has less contrast than it ends with.
async function dialogProblems(page) {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.evaluate((element) =>
    Promise.all(element.getAnimations({ subtree: true }).map(({ finished }) => finished)),
  );
  const { violations } = await new AxeBuilder({ page }).include('[role=dialog]').analyze();
  return violations.map(({ id }) => id);
}

for (const [who, paths] of Object.entries(PAGES)) {
  test(`${who} pages`, async ({ page }) => {
    test.slow();
    if (who !== 'guest') await logIn(page, `${who}@demo.test`);
    const found = [];
    for (const path of paths) {
      await page.goto(path);
      found.push(...(await problems(page)));
    }
    expect(found).toEqual([]);
  });
}

test('an order page and the open dialogs', async ({ page }) => {
  test.slow();
  await logIn(page, 'admin@demo.test');
  await page.goto('/dashboard/orders?view=packing');
  await page.getByRole('main').getByRole('link').click();
  await page.getByRole('button', { name: 'Ship order' }).click();
  expect(await dialogProblems(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Ship order' })).toBeFocused();
  expect(await problems(page)).toEqual([]);

  await page.goto('/dashboard/coupons');
  await page.getByRole('button', { name: 'Add coupon' }).click();
  expect(await dialogProblems(page)).toEqual([]);
});
