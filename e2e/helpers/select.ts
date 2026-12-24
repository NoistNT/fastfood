import type { Locator, Page } from '@playwright/test';

/** Opens the shared custom Select and chooses the option with the given accessible name. */
export async function chooseOption(page: Page, trigger: Locator, optionName: string) {
  await trigger.click();
  await page.getByRole('listbox').getByRole('option', { name: optionName, exact: true }).click();
}
