import { test, expect } from '@playwright/test';

test('homepage redirects to login', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login/);
  await expect(page).toHaveTitle(/FastFood/);
});

test('login page accessible', async ({ page }) => {
  await page.goto('/login');
  await expect(page.locator('h1').filter({ hasText: /Sign In/ })).toBeVisible();
});

test('dashboard requires authentication', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login/);
});

test('retired customer routes require authentication', async ({ page }) => {
  for (const path of ['/products', '/order', '/register', '/profile']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
  }
});
