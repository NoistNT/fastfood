import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

/**
 * Radix overlay layers mount their focus scope and DismissableLayer Escape
 * listener in passive effects. Wait until focus has settled inside the layer
 * before sending Escape so fast keyboard journeys never race that listener.
 */
async function expectLayerFocused(layer: Locator): Promise<void> {
  await expect(layer).toBeVisible();
  await expect
    .poll(() => layer.evaluate((node) => node.contains(node.ownerDocument.activeElement)))
    .toBe(true);
}

export async function closeLayerWithEscape(page: Page, layer: Locator): Promise<void> {
  await expectLayerFocused(layer);
  await page.keyboard.press('Escape');
  await expect(layer).toHaveCount(0);
}
