import type { UserEvent } from '@testing-library/user-event';

import { screen, within } from '@testing-library/react';

/** Opens the shared custom Select and chooses the option with the given accessible name. */
export async function chooseOption(user: UserEvent, trigger: HTMLElement, name: string | RegExp) {
  await user.click(trigger);
  const listbox = await screen.findByRole('listbox');
  await user.click(within(listbox).getByRole('option', { name }));
}
