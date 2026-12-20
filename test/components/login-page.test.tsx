import { fireEvent, render, screen, waitFor, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const pushMock = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock('next-intl', async () => {
  const { createTestTranslator } = await import('@/test/utils/message-resolver');
  return { useTranslations: createTestTranslator };
});

import { AuthProvider } from '@/modules/auth/context/auth-context';
import LoginPage from '@/app/login/page';
import { deferred } from '@/test/utils/deferred';

const mockFetch = vi.fn();
global.fetch = mockFetch;

function renderLogin() {
  return render(
    <AuthProvider initialUser={null}>
      <LoginPage />
    </AuthProvider>
  );
}

function fillCredentials() {
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'staff@example.com' },
  });
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: 'ValidPass1' },
  });
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', 'true');
    mockFetch.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('posts the form and wires autocomplete, placeholder, and password reveal', () => {
    const { container } = renderLogin();

    const form = container.querySelector('form');
    expect(form).toHaveAttribute('method', 'post');

    const email = screen.getByLabelText('Email');
    expect(email).toHaveAttribute('autocomplete', 'email');

    const password = screen.getByLabelText('Password');
    expect(password).toHaveAttribute('autocomplete', 'current-password');
    expect(password).toHaveAttribute('placeholder', 'Enter your password');
    expect(password).toHaveAttribute('type', 'password');

    const reveal = screen.getByRole('button', { name: 'Show password' });
    expect(reveal).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(reveal);
    expect(password).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('shows a persistent inline alert mapped to invalid credentials', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' },
      }),
    });

    renderLogin();
    fillCredentials();
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Invalid email or password. Please try again.');
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
  });

  it('maps rate-limited responses to a localized alert', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 429,
      json: async () => ({
        success: false,
        error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Too many login attempts' },
      }),
    });

    renderLogin();
    fillCredentials();
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Too many login attempts. Please wait a few minutes and try again.'
    );
  });

  it('maps network failures to a localized alert', async () => {
    mockFetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    renderLogin();
    fillCredentials();
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to reach the server. Check your connection and try again.'
    );
  });

  it('disables and inerts underlying controls and announces signing in while pending', async () => {
    const pending = deferred<Response>();
    mockFetch.mockReturnValueOnce(pending.promise);

    const { container } = renderLogin();
    fillCredentials();
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Signing in...'));
    expect(screen.queryByText('Checking session...')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeDisabled();
    expect(screen.getByLabelText('Password')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Try as staff' })).toBeDisabled();
    const form = container.querySelector('form');
    expect(form).toHaveAttribute('inert');
    expect(form).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Signing in...' })).toHaveAttribute(
      'aria-busy',
      'true'
    );

    await act(async () => {
      pending.resolve({
        ok: false,
        status: 401,
        json: async () => ({
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' },
        }),
      } as Response);
    });
  });

  it('does not bind the Ctrl+Enter shortcut on login', () => {
    renderLogin();
    fillCredentials();

    fireEvent.keyDown(screen.getByLabelText('Email'), { key: 'Enter', ctrlKey: true });

    expect(mockFetch).not.toHaveBeenCalled();
  });
});
