import { useState } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/modules/core/ui/dialog';

describe('Dialog', () => {
  it('renders trigger button', () => {
    render(
      <Dialog>
        <DialogTrigger>Open Dialog</DialogTrigger>
        <DialogContent>
          <DialogTitle>Dialog Title</DialogTitle>
          <p>Dialog content</p>
        </DialogContent>
      </Dialog>
    );

    expect(screen.getByText('Open Dialog')).toBeInTheDocument();
    expect(screen.queryByText('Dialog Title')).not.toBeInTheDocument();
  });

  it('opens dialog when trigger is clicked', () => {
    render(
      <Dialog>
        <DialogTrigger>Open Dialog</DialogTrigger>
        <DialogContent>
          <DialogTitle>Dialog Title</DialogTitle>
          <DialogDescription>Dialog description</DialogDescription>
          <p>Dialog content</p>
        </DialogContent>
      </Dialog>
    );

    const trigger = screen.getByText('Open Dialog');
    fireEvent.click(trigger);

    expect(screen.getByText('Dialog Title')).toBeInTheDocument();
    expect(screen.getByText('Dialog content')).toBeInTheDocument();
  });

  it('closes dialog when close button is clicked', () => {
    render(
      <Dialog>
        <DialogTrigger>Open Dialog</DialogTrigger>
        <DialogContent>
          <DialogTitle>Dialog Title</DialogTitle>
          <DialogDescription>Dialog description</DialogDescription>
          <p>Dialog content</p>
        </DialogContent>
      </Dialog>
    );

    // Open dialog
    fireEvent.click(screen.getByText('Open Dialog'));
    expect(screen.getByText('Dialog Title')).toBeInTheDocument();

    // Close dialog using close button
    const closeButton = screen.getByRole('button', { name: /close/i });
    fireEvent.click(closeButton);

    expect(screen.queryByText('Dialog Title')).not.toBeInTheDocument();
  });

  it('renders dialog header components', () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Test Title</DialogTitle>
            <DialogDescription>Test Description</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    );

    expect(screen.getByText('Test Title')).toHaveClass(
      'text-xl',
      'leading-tight',
      'font-bold',
      'tracking-tight'
    );
    expect(screen.getByText('Test Description')).toHaveClass('text-muted-foreground', 'text-sm');
    expect(screen.getByText('Test Title').closest('[data-slot="dialog-header"]')).toHaveClass(
      'flex',
      'flex-col',
      'gap-2'
    );
  });

  it('renders dialog footer', () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Dialog Title</DialogTitle>
          <DialogDescription>Dialog description</DialogDescription>
          <DialogFooter>
            <button>Cancel</button>
            <button>Confirm</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );

    const footer = screen.getByText('Cancel').closest('[data-slot="dialog-footer"]');
    expect(footer).toHaveClass(
      'flex',
      'flex-col-reverse',
      'gap-2',
      'sm:flex-row',
      'sm:justify-end'
    );
    expect(screen.getByText('Confirm')).toBeInTheDocument();
  });

  it('renders custom close button', () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Dialog Title</DialogTitle>
          <DialogDescription>Dialog description</DialogDescription>
          <DialogClose>Custom Close</DialogClose>
        </DialogContent>
      </Dialog>
    );

    expect(screen.getByText('Custom Close')).toBeInTheDocument();
  });

  it('handles controlled open state', () => {
    const { rerender } = render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Controlled Dialog</DialogTitle>
          <DialogDescription>Dialog description</DialogDescription>
        </DialogContent>
      </Dialog>
    );

    expect(screen.getByText('Controlled Dialog')).toBeInTheDocument();

    rerender(
      <Dialog open={false}>
        <DialogContent>
          <DialogTitle>Controlled Dialog</DialogTitle>
          <DialogDescription>Dialog description</DialogDescription>
        </DialogContent>
      </Dialog>
    );

    expect(screen.queryByText('Controlled Dialog')).not.toBeInTheDocument();
  });

  it('applies custom className to content', () => {
    render(
      <Dialog open>
        <DialogContent className="custom-dialog">
          <DialogTitle>Dialog Title</DialogTitle>
          <DialogDescription>Dialog description</DialogDescription>
          <p>Content</p>
        </DialogContent>
      </Dialog>
    );

    const content = screen.getByText('Content').closest('[data-slot="dialog-content"]');
    expect(content).toHaveClass('custom-dialog');
  });

  it('renders overlay with correct styling', () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Dialog Title</DialogTitle>
          <DialogDescription>Dialog description</DialogDescription>
          <p>Content</p>
        </DialogContent>
      </Dialog>
    );

    const overlay = document.querySelector('[data-slot="dialog-overlay"]');
    expect(overlay).toHaveClass('fixed', 'inset-0', 'z-50', 'bg-black/50');
  });

  it('closes on Escape', () => {
    render(
      <Dialog>
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent>
          <DialogTitle>Test</DialogTitle>
          <DialogDescription>Test description</DialogDescription>
        </DialogContent>
      </Dialog>
    );

    fireEvent.click(screen.getByText('Open'));
    expect(screen.getByText('Test')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    expect(screen.queryByText('Test')).not.toBeInTheDocument();
  });

  it('restores focus to the opener after close button and Escape dismissal', async () => {
    function ControlledDialog() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button
            type="button"
            onClick={() => setOpen(true)}
          >
            Open controlled
          </button>
          <Dialog
            open={open}
            onOpenChange={setOpen}
          >
            <DialogContent>
              <DialogTitle>Controlled dialog</DialogTitle>
              <DialogDescription>Controlled description</DialogDescription>
            </DialogContent>
          </Dialog>
        </>
      );
    }

    render(<ControlledDialog />);
    const opener = screen.getByRole('button', { name: 'Open controlled' });
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /close/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(opener).toHaveFocus());

    fireEvent.click(opener);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('returns focus to a pointer-clicked opener even when WebKit left focus on an earlier control', async () => {
    function PointerDialog() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button">Earlier control</button>
          <button
            type="button"
            onClick={() => setOpen(true)}
          >
            Pointer opener
          </button>
          <Dialog
            open={open}
            onOpenChange={setOpen}
          >
            <DialogContent>
              <DialogTitle>Pointer dialog</DialogTitle>
              <DialogDescription>Opened without replacing focus</DialogDescription>
            </DialogContent>
          </Dialog>
        </>
      );
    }

    render(<PointerDialog />);
    const earlier = screen.getByRole('button', { name: 'Earlier control' });
    const opener = screen.getByRole('button', { name: 'Pointer opener' });
    earlier.focus();
    expect(earlier).toHaveFocus();
    fireEvent.pointerDown(opener);
    fireEvent.click(opener);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('returns focus to the nested trigger and then to the parent dialog opener', async () => {
    function NestedDialogs() {
      const [parentOpen, setParentOpen] = useState(false);
      const [childOpen, setChildOpen] = useState(false);
      return (
        <>
          <button
            type="button"
            onClick={() => setParentOpen(true)}
          >
            Open parent
          </button>
          <Dialog
            open={parentOpen}
            onOpenChange={setParentOpen}
          >
            <DialogContent>
              <DialogTitle>Parent</DialogTitle>
              <DialogDescription>Parent description</DialogDescription>
              <button
                type="button"
                onClick={() => setChildOpen(true)}
              >
                Open nested
              </button>
            </DialogContent>
          </Dialog>
          <Dialog
            open={childOpen}
            onOpenChange={setChildOpen}
          >
            <DialogContent>
              <DialogTitle>Nested</DialogTitle>
              <DialogDescription>Nested description</DialogDescription>
            </DialogContent>
          </Dialog>
        </>
      );
    }

    render(<NestedDialogs />);
    const parentOpener = screen.getByRole('button', { name: 'Open parent' });
    parentOpener.focus();
    fireEvent.click(parentOpener);
    const nestedTrigger = screen.getByRole('button', { name: 'Open nested' });
    nestedTrigger.focus();
    fireEvent.click(nestedTrigger);
    expect(screen.getByRole('dialog', { name: 'Nested' })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Nested' })).not.toBeInTheDocument()
    );
    await waitFor(() => expect(nestedTrigger).toHaveFocus());

    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Parent' })).not.toBeInTheDocument()
    );
    await waitFor(() => expect(parentOpener).toHaveFocus());
  });

  it('renders with proper accessibility attributes', () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Test Dialog</DialogTitle>
          <DialogDescription>Dialog description</DialogDescription>
        </DialogContent>
      </Dialog>
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();

    const title = screen.getByRole('heading', { level: 2 });
    expect(title).toHaveTextContent('Test Dialog');
  });
});
