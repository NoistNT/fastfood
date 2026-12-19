import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const pushMock = vi.hoisted(() => vi.fn());
const toastMock = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
  useSearchParams: () => new URLSearchParams('token=reset-token-123'),
}));

vi.mock('next-intl', async () => {
  const en = (await import('@/messages/en.json')).default as Record<string, unknown>;
  function resolve(namespace: string, key: string): string {
    const full = `${namespace}.${key}`;
    const value = full.split('.').reduce<unknown>((node, segment) => {
      if (node && typeof node === 'object' && segment in node) {
        return (node as Record<string, unknown>)[segment];
      }
      return undefined;
    }, en);
    return typeof value === 'string' ? value : full;
  }
  return {
    useTranslations: (namespace: string) => (key: string) => resolve(namespace, key),
  };
});

vi.mock('@/modules/core/hooks/use-toast', () => ({
  useToast: () => ({ toast: toastMock }),
}));

import ResetPasswordPage from '@/app/reset-password/page';

const mockFetch = vi.fn();
global.fetch = mockFetch;

function fillPasswords() {
  fireEvent.change(screen.getByLabelText('New Password'), {
    target: { value: 'ValidPass1' },
  });
  fireEvent.change(screen.getByLabelText('Confirm Password'), {
    target: { value: 'ValidPass1' },
  });
}

describe('ResetPasswordPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
  });

  it('renders the form with post method, main target, consistent heading, and link back', () => {
    render(<ResetPasswordPage />);

    expect(document.getElementById('main-content')).toBeInTheDocument();
    const form = document.querySelector('form');
    expect(form).toHaveAttribute('method', 'post');

    const heading = screen.getByRole('heading', { name: 'Reset Your Password' });
    expect(heading).toHaveClass('text-2xl', 'font-semibold', 'tracking-tight');
    expect(screen.getByRole('link', { name: 'Back to Sign In' })).toHaveAttribute('href', '/login');

    expect(screen.getByLabelText('New Password')).not.toHaveFocus();
    const toggles = screen.getAllByRole('button', { name: /^Show .*password$/ });
    for (const toggle of toggles) {
      expect(toggle).toHaveAttribute('type', 'button');
      expect(toggle).toHaveClass('top-1/2', '-translate-y-1/2', 'right-0');
    }
  });

  it('maps rate-limited reset failures to a localized toast without raw server text', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 429,
      json: async () => ({
        success: false,
        error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Too many requests from server' },
      }),
    });

    render(<ResetPasswordPage />);
    fillPasswords();
    fireEvent.click(screen.getByRole('button', { name: 'Reset Password' }));

    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith({
        title: 'Reset Failed',
        description: 'Too many requests. Please wait a moment and try again.',
        variant: 'destructive',
      })
    );
    expect(JSON.stringify(toastMock.mock.calls)).not.toContain('Too many requests from server');
  });

  it('reports invalid or expired reset tokens with the localized invalid-link toast', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: async () => ({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid or expired token' },
      }),
    });

    render(<ResetPasswordPage />);
    fillPasswords();
    fireEvent.click(screen.getByRole('button', { name: 'Reset Password' }));

    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith({
        title: 'Invalid Link',
        description: 'This password reset link is invalid or expired.',
        variant: 'destructive',
      })
    );
  });

  it('resets successfully, toasts, and navigates to login', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, data: { message: 'done' } }),
    });

    render(<ResetPasswordPage />);
    fillPasswords();
    fireEvent.click(screen.getByRole('button', { name: 'Reset Password' }));

    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith({
        title: 'Password Reset Successful',
        description: 'Your password has been reset. You can now sign in with your new password.',
      })
    );
    expect(pushMock).toHaveBeenCalledWith('/login');
  });
});
