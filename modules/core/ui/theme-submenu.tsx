'use client';

import { Moon, Sun } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';

import {
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@/modules/core/ui/dropdown-menu';

export function ThemeSubmenu() {
  const t = useTranslations('ModeToggle');
  const { theme, setTheme } = useTheme();

  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <Sun
          className="size-4 dark:hidden"
          aria-hidden="true"
        />
        <Moon
          className="hidden size-4 dark:block"
          aria-hidden="true"
        />
        <span>{t('theme')}</span>
      </DropdownMenuSubTrigger>
      <DropdownMenuPortal>
        <DropdownMenuSubContent>
          <DropdownMenuRadioGroup
            value={theme ?? 'system'}
            onValueChange={setTheme}
          >
            <DropdownMenuRadioItem value="light">{t('light')}</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="dark">{t('dark')}</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="system">{t('system')}</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuSubContent>
      </DropdownMenuPortal>
    </DropdownMenuSub>
  );
}
