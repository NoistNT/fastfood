import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock next/navigation
const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

// Mock the toast hook
const mockToast = vi.fn();
vi.mock('@/modules/core/hooks/use-toast', () => ({
  useToast: () => ({
    toast: mockToast,
  }),
}));

vi.mock('next-intl', async () => {
  const { createTestTranslator } = await import('@/test/utils/message-resolver');
  return { useTranslations: createTestTranslator };
});

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

import ForgotPasswordPage from '@/app/forgot-password/page';
import { deferred } from '@/test/utils/deferred';

describe('ForgotPasswordPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true, data: { message: 'Email sent' } }),
    });
  });

  it('renders the forgot password form', () => {
    render(<ForgotPasswordPage />);

    expect(screen.getByRole('region', { name: /forgot password/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /forgot password/i })).toBeInTheDocument();
    const email = screen.getByLabelText(/email/i);
    expect(email).toBeInTheDocument();
    expect(email).not.toHaveFocus();
    expect(screen.getByRole('button', { name: /send reset link/i })).toBeInTheDocument();
    expect(document.querySelector('form')).toHaveAttribute('method', 'post');
  });

  it('shows validation error for invalid email', async () => {
    render(<ForgotPasswordPage />);

    const emailInput = screen.getByLabelText(/email/i);
    const submitButton = screen.getByRole('button', { name: /send reset link/i });

    fireEvent.change(emailInput, { target: { value: 'invalid-email' } });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
    });
  });

  it('submits the form successfully, shows email sent state, and focuses its heading', async () => {
    render(<ForgotPasswordPage />);

    const emailInput = screen.getByLabelText(/email/i);
    const submitButton = screen.getByRole('button', { name: /send reset link/i });

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith('/api/auth/password-reset/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: 'test@example.com' }),
      });
    });

    await waitFor(() => {
      expect(screen.getByText(/check your email/i)).toBeInTheDocument();
      expect(screen.getByText(/test@example\.com/)).toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: /check your email/i })).toHaveFocus();
    expect(mockToast).not.toHaveBeenCalled();
  });

  it('shows a localized error toast on API failure without raw server text', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({ error: { message: 'API Error' } }),
    });

    render(<ForgotPasswordPage />);

    const emailInput = screen.getByLabelText(/email/i);
    const submitButton = screen.getByRole('button', { name: /send reset link/i });

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockToast).toHaveBeenCalledWith({
        title: 'Error',
        description: 'An error occurred. Please try again.',
        variant: 'destructive',
      });
    });
  });

  it('renders back to login as a link', () => {
    render(<ForgotPasswordPage />);

    const backLink = screen.getByRole('link', { name: /back to sign in/i });
    expect(backLink).toHaveAttribute('href', '/login');
  });

  it.each(['ctrlKey', 'metaKey'] as const)('submits the form with %s+Enter', async (modifier) => {
    render(<ForgotPasswordPage />);

    const emailInput = screen.getByLabelText(/email/i);
    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.keyDown(emailInput, { key: 'Enter', [modifier]: true });

    await waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole('heading', { name: /check your email/i })).toBeInTheDocument();
  });

  it('ignores Ctrl+Enter outside the form', () => {
    render(<ForgotPasswordPage />);

    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'test@example.com' },
    });
    fireEvent.keyDown(document.body, { key: 'Enter', ctrlKey: true });

    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('marks the form busy and ignores duplicate shortcuts while pending', async () => {
    const pending = deferred<Response>();
    mockFetch.mockReturnValueOnce(pending.promise);
    render(<ForgotPasswordPage />);

    const emailInput = screen.getByLabelText(/email/i);
    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    const form = document.querySelector('form');
    expect(form).not.toHaveAttribute('aria-busy');

    fireEvent.keyDown(emailInput, { key: 'Enter', ctrlKey: true });
    await waitFor(() => expect(form).toHaveAttribute('aria-busy', 'true'));
    expect(emailInput).toBeDisabled();
    expect(screen.getByRole('button', { name: /sending/i })).toBeDisabled();

    fireEvent.keyDown(emailInput, { key: 'Enter', ctrlKey: true });
    expect(mockFetch).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve({
        ok: true,
        json: async () => ({ success: true, data: { message: 'Email sent' } }),
      } as Response);
    });
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: /check your email/i })).toBeInTheDocument()
    );
  });
});
