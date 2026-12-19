import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

/**
 * Radix Dialog mounts its focus scope and DismissableLayer Escape listener in
 * passive effects. Wait until focus has settled inside the dialog before
 * sending Escape so fast keyboard journeys never race that listener.
 */
export async function expectDialogReady(dialog: Locator): Promise<void> {
  await expect(dialog).toBeVisible();
  await expect
    .poll(() => dialog.evaluate((node) => node.contains(node.ownerDocument.activeElement)))
    .toBe(true);
}

export async function closeDialogWithEscape(page: Page, dialog: Locator): Promise<void> {
  await expectDialogReady(dialog);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
}
