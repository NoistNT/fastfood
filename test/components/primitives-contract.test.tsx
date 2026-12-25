import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/modules/core/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/modules/core/ui/dropdown-menu';
import { Label } from '@/modules/core/ui/label';
import { SheetContent, SheetTitle } from '@/modules/core/ui/sheet';
import { Switch } from '@/modules/core/ui/switch';
import { Sheet as SheetRoot } from '@/modules/core/ui/utils-sheet';

describe('shared primitive contract', () => {
  it('keeps form labels at the 12px label scale', () => {
    render(<Label htmlFor="field">Field label</Label>);
    const label = screen.getByText('Field label');
    expect(label).toHaveClass('text-xs', 'font-medium');
    expect(label).not.toHaveClass('text-sm');
  });

  it('uses sized pill tracks and tokenized disabled switches', () => {
    const { rerender } = render(
      <Switch
        aria-label="Default switch"
        defaultChecked
      />
    );
    const defaultSwitch = screen.getByRole('switch', { name: 'Default switch' });
    const defaultThumb = defaultSwitch.querySelector('[data-slot="switch-thumb"]');
    expect(defaultSwitch).toHaveClass('data-[size=default]:h-5', 'data-[size=default]:w-9');
    expect(defaultThumb).toHaveClass('size-4', 'group-data-[state=checked]/switch:translate-x-4');
    expect(defaultThumb).not.toHaveClass('size-3');

    rerender(
      <Switch
        aria-label="Small switch"
        size="sm"
        defaultChecked
      />
    );
    const smallSwitch = screen.getByRole('switch', { name: 'Small switch' });
    const smallThumb = smallSwitch.querySelector('[data-slot="switch-thumb"]');
    expect(smallSwitch).toHaveClass('data-[size=sm]:h-4', 'data-[size=sm]:w-7');
    expect(smallThumb).toHaveClass('size-3', 'group-data-[state=checked]/switch:translate-x-3');
    expect(smallThumb).not.toHaveClass('size-4');

    rerender(
      <Switch
        aria-label="Disabled switch"
        defaultChecked
        disabled
      />
    );
    const disabledSwitch = screen.getByRole('switch', { name: 'Disabled switch' });
    const disabledThumb = disabledSwitch.querySelector('[data-slot="switch-thumb"]');
    expect(disabledSwitch).toHaveClass('bg-disabled');
    expect(disabledSwitch).not.toHaveClass('data-[state=checked]:bg-primary');
    expect(disabledThumb).toHaveClass('bg-disabled-foreground');
    expect(disabledThumb).not.toHaveClass('bg-card');
  });

  it('uses muted text tokens and explicit disabled tokens for dialog and sheet close controls', () => {
    const dialogView = render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Dialog title</DialogTitle>
          <DialogDescription>Dialog description</DialogDescription>
        </DialogContent>
      </Dialog>
    );
    const dialogClose = screen.getByRole('button', { name: 'close' });
    expect(dialogClose).toHaveClass('text-muted-foreground', 'disabled:text-disabled-foreground');
    expect(dialogClose).not.toHaveClass('opacity-70');
    expect(dialogClose).not.toHaveClass('data-[state=open]:bg-accent');
    expect(dialogClose).not.toHaveClass('data-[state=open]:text-muted-foreground');
    dialogView.unmount();

    render(
      <SheetRoot open>
        <SheetContent>
          <SheetTitle>Sheet title</SheetTitle>
        </SheetContent>
      </SheetRoot>
    );
    const sheetClose = screen.getByRole('button', { name: 'close' });
    expect(sheetClose).toHaveClass('text-muted-foreground', 'disabled:text-disabled-foreground');
    expect(sheetClose).not.toHaveClass('opacity-70');
    expect(sheetClose).not.toHaveClass('data-[state=open]:bg-secondary');
  });

  it('keeps dropdown indicators ember and disabled items on explicit text tokens', () => {
    render(
      <DropdownMenu open>
        <DropdownMenuContent>
          <DropdownMenuItem>Available</DropdownMenuItem>
          <DropdownMenuItem disabled>Unavailable</DropdownMenuItem>
          <DropdownMenuCheckboxItem
            checked
            onCheckedChange={() => undefined}
          >
            Checked option
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );

    const disabledItem = screen.getByRole('menuitem', { name: 'Unavailable' });
    expect(disabledItem).toHaveAttribute('data-disabled');
    expect(disabledItem).toHaveClass('data-disabled:text-disabled-foreground');
    expect(disabledItem).not.toHaveClass('data-disabled:opacity-50');

    const checkedItem = screen.getByRole('menuitemcheckbox', { name: 'Checked option' });
    expect(checkedItem.querySelector('svg')).toHaveClass('text-primary');
  });
});
