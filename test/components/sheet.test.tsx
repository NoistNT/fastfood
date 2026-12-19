import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

import { SheetContent, SheetDescription, SheetTitle } from '@/modules/core/ui/sheet';
import { Sheet, SheetTrigger } from '@/modules/core/ui/utils-sheet';

describe('Sheet focus restoration', () => {
  it('restores focus to the opener when a controlled sheet closes', async () => {
    function ControlledSheet() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button
            type="button"
            onClick={() => setOpen(true)}
          >
            Open filters
          </button>
          <Sheet
            open={open}
            onOpenChange={setOpen}
          >
            <SheetContent>
              <SheetTitle>Filters</SheetTitle>
              <SheetDescription>Filter orders</SheetDescription>
            </SheetContent>
          </Sheet>
        </>
      );
    }

    render(<ControlledSheet />);
    const opener = screen.getByRole('button', { name: 'Open filters' });
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole('dialog', { name: 'Filters' })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('still opens from a SheetTrigger', () => {
    render(
      <Sheet>
        <SheetTrigger>Open sheet</SheetTrigger>
        <SheetContent>
          <SheetTitle>Sheet title</SheetTitle>
          <SheetDescription>Sheet description</SheetDescription>
        </SheetContent>
      </Sheet>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open sheet' }));
    expect(screen.getByRole('dialog', { name: 'Sheet title' })).toBeInTheDocument();
  });
});
