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
