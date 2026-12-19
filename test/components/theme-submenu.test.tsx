import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const setThemeMock = vi.hoisted(() => vi.fn());

vi.mock('next-themes', () => ({
  useTheme: () => ({ theme: 'dark', setTheme: setThemeMock }),
}));

vi.mock('next-intl', async () => {
  const { createTestTranslator } = await import('@/test/utils/message-resolver');
  return { useTranslations: createTestTranslator };
});

import { DropdownMenu, DropdownMenuContent } from '@/modules/core/ui/dropdown-menu';
import { ThemeSubmenu } from '@/modules/core/ui/theme-submenu';

describe('ThemeSubmenu', () => {
  it('exposes radio menu items with the active theme checked', async () => {
    render(
      <DropdownMenu open>
        <DropdownMenuContent>
          <ThemeSubmenu />
        </DropdownMenuContent>
      </DropdownMenu>
    );

    const submenuTrigger = screen.getByRole('menuitem', { name: 'Theme' });
    fireEvent.pointerMove(submenuTrigger);
    fireEvent.click(submenuTrigger);

    const dark = await screen.findByRole('menuitemradio', { name: 'Dark' });
    expect(dark).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('menuitemradio', { name: 'Light' })).toHaveAttribute(
      'aria-checked',
      'false'
    );

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Light' }));
    expect(setThemeMock).toHaveBeenCalledWith('light');
  });
});
