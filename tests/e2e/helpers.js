import { expect } from '@playwright/test';

export const DEMO_PASSWORD = 'demo-password';

export async function fillLogin(page, email, password = DEMO_PASSWORD) {
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
}

export async function logIn(page, email) {
  await page.goto('/login');
  await fillLogin(page, email);
  await expect(page).not.toHaveURL(/login/);
}

export async function register(page, email = 'nour@example.com') {
  await page.goto('/register');
  await page.getByLabel('Full name').fill('Nour Samir');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mobile number').fill('01098765432');
  await page.getByLabel('Password', { exact: true }).fill('first-password');
  await page.getByLabel('Password again', { exact: true }).fill('first-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('button', { name: /Nour Samir/ })).toBeVisible();
}

export async function staffLogOut(page, isMobile) {
  if (isMobile) await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL('/login');
}

// Changes the demo data the way another person or tab would, behind the back of
// the open page. `change` runs in the browser, so it can use only its arguments.
export const changeDemoData = (page, change, value) =>
  page.evaluate(
    ([source, argument]) => {
      const db = JSON.parse(localStorage['dukkan.demo-db']);
      new Function('db', 'value', `(${source})(db, value)`)(db, argument);
      localStorage['dukkan.demo-db'] = JSON.stringify(db);
    },
    [change.toString(), value],
  );

// Holds every change sent to `path` until window.release() in the page, so a
// test can look at the screen while it waits. release(false) loses them.
export const holdChanges = (page, path) =>
  page.evaluate((part) => {
    const original = window.fetch;
    const held = [];
    window.release = (arrives = true) => {
      for (const go of held.splice(0)) go(arrives);
    };
    window.fetch = async (url, options, ...rest) => {
      if (options?.method !== 'GET' && new URL(url).pathname.includes(part)) {
        const arrives = await new Promise((resolve) => held.push(resolve));
        if (!arrives) throw new TypeError('connection lost');
      }
      return original(url, options, ...rest);
    };
  }, path);
