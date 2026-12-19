'use client';

import type { ReactNode } from 'react';

import { Loader2, MoreHorizontal } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/modules/core/ui/dropdown-menu';

export interface DirectoryRowAction {
  id: string;
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  destructive?: boolean;
  disabled?: boolean;
}

interface DirectoryRowActionsProps {
  label: string;
  actions: DirectoryRowAction[];
  busy?: boolean;
}

export function DirectoryRowActions({ label, actions, busy = false }: DirectoryRowActionsProps) {
  const orderedActions = [
    ...actions.filter((action) => !action.destructive),
    ...actions.filter((action) => action.destructive),
  ];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          disabled={busy}
        >
          {busy ? (
            <Loader2
              className="size-4 animate-spin"
              aria-hidden="true"
            />
          ) : (
            <MoreHorizontal
              className="size-4"
              aria-hidden="true"
            />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {orderedActions.map((action) => (
          <DropdownMenuItem
            key={action.id}
            disabled={action.disabled}
            className={action.destructive ? 'text-destructive focus:text-destructive' : undefined}
            onSelect={action.onSelect}
          >
            {action.icon}
            {action.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
