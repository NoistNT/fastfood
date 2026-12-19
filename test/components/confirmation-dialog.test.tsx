import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

import { ConfirmationDialog } from '@/modules/core/ui/confirmation-dialog';

describe('ConfirmationDialog', () => {
  it('keeps the confirm button named and busy while loading', () => {
    const onOpenChange = vi.fn();
    render(
      <ConfirmationDialog
        open
        onOpenChange={onOpenChange}
        title="Cancel order"
        description="This cannot be undone."
        onConfirm={vi.fn()}
        isLoading
        cancelText="Keep"
        confirmText="Cancel order"
      />
    );

    const confirmButton = screen.getByRole('button', { name: 'Cancel order' });
    expect(confirmButton).toBeDisabled();
    expect(confirmButton).toHaveAttribute('aria-busy', 'true');
    const spinner = confirmButton.querySelector('svg');
    expect(spinner).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('dialog', { name: 'Cancel order' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keep' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'close' }));
    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('shows the confirm label with no busy state when idle', () => {
    render(
      <ConfirmationDialog
        open
        onOpenChange={vi.fn()}
        title="Cancel order"
        description="This cannot be undone."
        onConfirm={vi.fn()}
        cancelText="Keep"
        confirmText="Cancel order"
      />
    );

    const confirmButton = screen.getByRole('button', { name: 'Cancel order' });
    expect(confirmButton).toBeEnabled();
    expect(confirmButton).not.toHaveAttribute('aria-busy');
  });
});
