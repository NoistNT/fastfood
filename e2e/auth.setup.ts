import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

import { test as setup } from '@playwright/test';

import { signIn } from '@/e2e/helpers/auth';

export const ADMIN_STORAGE_STATE = 'e2e/.auth/admin.json';

setup.skip(!process.env.E2E_DB_URL, 'Requires seeded database (E2E_DB_URL)');

setup('authenticate as admin', async ({ page }) => {
  mkdirSync(dirname(ADMIN_STORAGE_STATE), { recursive: true });
  await signIn(page, 'john.doe@example.com', 'AdminDemo2026', 15000);
  await page.context().storageState({ path: ADMIN_STORAGE_STATE });
});
