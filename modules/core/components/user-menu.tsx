'use client';

import type { ReactNode } from 'react';

import { ChevronsUpDown } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { useAuth } from '@/modules/auth/context/auth-context';
import { Button } from '@/modules/core/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/modules/core/ui/dropdown-menu';
import { ThemeSubmenu } from '@/modules/core/ui/theme-submenu';
import { UserAvatar } from '@/modules/core/components/user-avatar';

interface UserMenuProps {
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    imageUrl?: string | null;
  };
  /** Rendered between Profile and the Theme submenu (e.g., admin-only Dashboard link) */
  extraItems?: ReactNode;
  /** `sidebar` renders the full account row at the bottom of the navigation; `icon` is the compact avatar trigger. */
  variant?: 'icon' | 'sidebar';
}

export function UserMenu({ user, extraItems, variant = 'icon' }: UserMenuProps) {
  const t = useTranslations('Components.header');
  const tAuth = useTranslations('Features.auth.navigation');
  const { logout } = useAuth();
  const isSidebar = variant === 'sidebar';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {isSidebar ? (
          <Button
            variant="ghost"
            size="account"
            data-slot="user-menu-trigger"
            suppressHydrationWarning
          >
            <UserAvatar
              name={user.name}
              email={user.email}
              imageUrl={user.imageUrl}
              className="size-8"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium leading-4">
                {user.name ?? user.email}
              </span>
              <span className="block truncate text-xs font-normal leading-4 text-muted-foreground">
                {user.email}
              </span>
            </span>
            <ChevronsUpDown
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </Button>
        ) : (
          <Button
            variant="avatar"
            size="icon-sm"
            aria-label={t('userMenu')}
            data-slot="user-menu-trigger"
            suppressHydrationWarning
          >
            <UserAvatar
              name={user.name}
              email={user.email}
              imageUrl={user.imageUrl}
              className="size-8"
            />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="w-56"
        align={isSidebar ? 'start' : 'end'}
      >
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium leading-none">{user.name ?? user.email}</p>
            <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {extraItems}
        <ThemeSubmenu />
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => void logout()}>{tAuth('logout')}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
