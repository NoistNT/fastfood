import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => `Components.toast.${key}`,
}));

import { useToast } from '@/modules/core/hooks/use-toast';
import { Toaster } from '@/modules/core/ui/toaster';

describe('Toaster accessibility', () => {
  beforeEach(() => {
    const { result } = renderHook(() => useToast());
    act(() => {
      result.current.dismiss();
    });
  });

  it('labels the viewport and close control and exposes polite status live regions', async () => {
    render(<Toaster />);
    const { result } = renderHook(() => useToast());

    act(() => {
      result.current.toast({
        title: 'Saved',
        description: 'Changes stored.',
      });
    });

    await waitFor(() => expect(screen.getByText('Saved')).toBeInTheDocument());

    const region = screen.getByRole('region', { name: 'Components.toast.viewport' });
    expect(region).toBeInTheDocument();

    const toast = screen.getByText('Saved').closest('[data-slot="toast"]') as HTMLElement;
    expect(toast).toHaveAttribute('role', 'status');
    expect(toast).toHaveAttribute('aria-live', 'polite');
    expect(toast).toHaveAttribute('aria-atomic', 'true');

    const close = screen.getByRole('button', { name: 'Components.toast.close' });
    const icon = close.querySelector('svg');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
  });

  it('announces destructive toasts assertively', async () => {
    render(<Toaster />);
    const { result } = renderHook(() => useToast());

    act(() => {
      result.current.toast({
        title: 'Delete failed',
        variant: 'destructive',
      });
    });

    await waitFor(() => expect(screen.getByText('Delete failed')).toBeInTheDocument());
    const alert = screen.getByText('Delete failed').closest('[data-slot="toast"]') as HTMLElement;
    expect(alert).toHaveAttribute('role', 'status');
    expect(alert).toHaveAttribute('aria-live', 'assertive');
    expect(screen.getByRole('button', { name: 'Components.toast.close' })).toBeInTheDocument();
  });
});
