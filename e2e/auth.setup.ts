import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

import { test as setup } from '@playwright/test';

export const ADMIN_STORAGE_STATE = 'e2e/.auth/admin.json';

setup.skip(!process.env.E2E_DB_URL, 'Requires seeded database (E2E_DB_URL)');

setup('authenticate as admin', async ({ page }) => {
  mkdirSync(dirname(ADMIN_STORAGE_STATE), { recursive: true });
  await page.goto('/login');
  await page.getByLabel('Email').fill('john.doe@example.com');
  await page.getByLabel('Password', { exact: true }).fill('AdminDemo2026');
  await page.getByRole('button', { name: 'Sign In' }).click();
  await page.waitForURL('**/dashboard', { timeout: 15000 });
  await page.context().storageState({ path: ADMIN_STORAGE_STATE });
});
