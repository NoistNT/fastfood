import type { Page } from '@playwright/test';

import { msg } from '@/e2e/helpers/i18n';

export async function signIn(
  page: Page,
  email: string,
  password: string,
  timeout = 10000
): Promise<void> {
  await page.goto('/login');
  await page.getByLabel(msg('Features.auth.login.emailLabel')).fill(email);
  await page.getByLabel(msg('Features.auth.login.passwordLabel'), { exact: true }).fill(password);
  await page
    .locator('form')
    .getByRole('button', { name: msg('Features.auth.login.submit') })
    .click();
  await page.waitForURL('**/dashboard', { timeout });
}
