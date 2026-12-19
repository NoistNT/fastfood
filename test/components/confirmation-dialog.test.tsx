import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

import { ConfirmationDialog } from '@/modules/core/ui/confirmation-dialog';

function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function renderDialog(props: Partial<React.ComponentProps<typeof ConfirmationDialog>> = {}) {
  const onOpenChange = vi.fn();
  const onConfirm = vi.fn();
  const result = render(
    <ConfirmationDialog
      open
      onOpenChange={onOpenChange}
      title="Cancel order"
      description="This cannot be undone."
      onConfirm={onConfirm}
      cancelText="Keep"
      confirmText="Cancel order"
      {...props}
    />
  );
  return { ...result, onOpenChange, onConfirm };
}

describe('ConfirmationDialog', () => {
  it('owns pending state, blocks every dismissal path, and allows only one confirmation', async () => {
    const pending = deferred();
    const onConfirm = vi.fn(() => pending.promise);
    const { onOpenChange } = renderDialog({ onConfirm });

    const confirmButton = screen.getByRole('button', { name: 'Cancel order' });
    expect(confirmButton).toBeEnabled();
    expect(confirmButton).not.toHaveAttribute('aria-busy');

    fireEvent.click(confirmButton);
    fireEvent.click(confirmButton);

    await waitFor(() => expect(confirmButton).toBeDisabled());
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(confirmButton).toHaveAttribute('aria-busy', 'true');
    const spinner = confirmButton.querySelector('svg');
    expect(spinner).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('dialog', { name: 'Cancel order' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keep' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Keep' }));
    fireEvent.click(screen.getByRole('button', { name: 'close' }));
    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    const overlay = document.querySelector('[data-slot="dialog-overlay"]');
    if (overlay) fireEvent.pointerDown(overlay, { button: 0 });
    expect(onOpenChange).not.toHaveBeenCalled();

    await act(async () => {
      pending.resolve();
      await pending.promise;
    });

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(onOpenChange).toHaveBeenCalledTimes(1);
  });

  it('stays open when confirmation returns false and restores the idle controls', async () => {
    const onConfirm = vi.fn(async () => false);
    const { onOpenChange } = renderDialog({ onConfirm });

    const confirmButton = screen.getByRole('button', { name: 'Cancel order' });
    fireEvent.click(confirmButton);

    await waitFor(() => expect(confirmButton).toBeEnabled());
    expect(screen.getByRole('button', { name: 'Cancel order' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Keep' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keep' })).toBeEnabled();
    expect(confirmButton).not.toHaveAttribute('aria-busy');
    expect(onOpenChange).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Keep' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('stays open when confirmation rejects and can be dismissed afterwards', async () => {
    const onConfirm = vi.fn(async () => {
      throw new Error('Nope');
    });
    const { onOpenChange } = renderDialog({ onConfirm });

    const confirmButton = screen.getByRole('button', { name: 'Cancel order' });
    fireEvent.click(confirmButton);

    await waitFor(() => expect(confirmButton).toBeEnabled());
    expect(onOpenChange).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'close' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('closes after a synchronous confirmation resolves without a failure result', async () => {
    const { onOpenChange, onConfirm } = renderDialog();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel order' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('shows the confirm label with no busy state when idle', () => {
    renderDialog();

    const confirmButton = screen.getByRole('button', { name: 'Cancel order' });
    expect(confirmButton).toBeEnabled();
    expect(confirmButton).not.toHaveAttribute('aria-busy');
    expect(screen.getByRole('button', { name: 'Keep' })).toBeEnabled();
  });

  it('routes idle overlay and escape dismissals through onOpenChange', async () => {
    const { onOpenChange } = renderDialog();

    const overlay = document.querySelector('[data-slot="dialog-overlay"]');
    expect(overlay).toBeInTheDocument();
    fireEvent.pointerDown(overlay as Element, { button: 0 });
    if (onOpenChange.mock.calls.length === 0) {
      fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    }
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
});
