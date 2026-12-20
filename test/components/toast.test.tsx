import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useToast } from '@/modules/core/hooks/use-toast';
import { Toaster } from '@/modules/core/ui/toaster';
import enMessages from '@/messages/en.json';
import esMessages from '@/messages/es.json';

const catalogs = { en: enMessages, es: esMessages } as const;

function renderToaster(locale: keyof typeof catalogs = 'en') {
  const onError = vi.fn();
  render(
    <NextIntlClientProvider
      locale={locale}
      messages={catalogs[locale]}
      onError={onError}
    >
      <Toaster />
    </NextIntlClientProvider>
  );
  return { onError };
}

describe('Toaster accessibility', () => {
  beforeEach(() => {
    const { result } = renderHook(() => useToast());
    act(() => {
      result.current.dismiss();
    });
  });

  it('labels the viewport and close control and exposes polite status live regions', async () => {
    const { onError } = renderToaster();
    const { result } = renderHook(() => useToast());

    act(() => {
      result.current.toast({
        title: 'Saved',
        description: 'Changes stored.',
      });
    });

    await waitFor(() => expect(screen.getByText('Saved')).toBeInTheDocument());

    const region = screen.getByRole('region', { name: 'Notifications (F8)' });
    expect(region).toHaveAttribute('aria-label', 'Notifications (F8)');
    expect(onError).not.toHaveBeenCalled();

    const toast = screen.getByText('Saved').closest('[data-slot="toast"]') as HTMLElement;
    expect(toast).toHaveAttribute('role', 'status');
    expect(toast).toHaveAttribute('aria-live', 'polite');
    expect(toast).toHaveAttribute('aria-atomic', 'true');

    const close = screen.getByRole('button', { name: 'Dismiss notification' });
    const icon = close.querySelector('svg');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
  });

  it('announces destructive toasts assertively', async () => {
    renderToaster();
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
    expect(screen.getByRole('button', { name: 'Dismiss notification' })).toBeInTheDocument();
  });

  it('keeps the localized Spanish viewport label without formatting errors', () => {
    const { onError } = renderToaster('es');

    const region = screen.getByRole('region', { name: 'Notificaciones (F8)' });
    expect(region).toHaveAttribute('aria-label', 'Notificaciones (F8)');
    expect(region.getAttribute('aria-label')).not.toContain('{hotkey}');
    expect(onError).not.toHaveBeenCalled();
  });
});
