import {
  act,
  createEvent,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const toastMock = vi.hoisted(() => vi.fn());

vi.mock('next-intl', async () => {
  const { createTestTranslator } = await import('@/test/utils/message-resolver');
  return { useTranslations: createTestTranslator };
});

vi.mock('@/modules/core/hooks/use-toast', () => ({
  useToast: () => ({ toast: toastMock }),
}));

import { ApiError } from '@/modules/core/lib/api-client';
import {
  useAuthSubmission,
  type UseAuthSubmissionOptions,
} from '@/modules/core/hooks/use-auth-submission';
import { deferred } from '@/test/utils/deferred';

function SubmissionFormHarness({
  scope = 'forgotPassword',
  options,
  action,
}: {
  scope?: 'login' | 'forgotPassword' | 'resetPassword';
  options?: UseAuthSubmissionOptions;
  action: () => Promise<void>;
}) {
  const { submit, formProps } = useAuthSubmission(scope, options);
  return (
    <form
      {...formProps}
      onSubmit={(event) => {
        event.preventDefault();
        void submit(action);
      }}
    >
      <input aria-label="Email" />
      <button type="submit">Submit</button>
    </form>
  );
}

describe('useAuthSubmission', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sets pending state while the action runs and clears it on success', async () => {
    const pending = deferred<void>();
    const action = vi.fn(() => pending.promise);
    const { result } = renderHook(() => useAuthSubmission('forgotPassword'));

    let submission!: Promise<void>;
    act(() => {
      submission = result.current.submit(action);
    });
    expect(result.current.isSubmitting).toBe(true);

    await act(async () => {
      pending.resolve();
      await submission;
    });
    expect(result.current.isSubmitting).toBe(false);
    expect(action).toHaveBeenCalledTimes(1);
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('suppresses duplicate submissions while one is pending', async () => {
    const pending = deferred<void>();
    const first = vi.fn(() => pending.promise);
    const second = vi.fn(async () => {});
    const { result } = renderHook(() => useAuthSubmission('forgotPassword'));

    let submission!: Promise<void>;
    act(() => {
      submission = result.current.submit(first);
    });
    await act(async () => {
      await result.current.submit(second);
    });
    expect(second).not.toHaveBeenCalled();

    await act(async () => {
      pending.resolve();
      await submission;
    });
    expect(first).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      'forgotPassword',
      'RATE_LIMIT_EXCEEDED',
      429,
      'Error',
      'Too many requests. Please wait a moment and try again.',
    ],
    [
      'forgotPassword',
      'NETWORK_ERROR',
      0,
      'Error',
      'Unable to reach the server. Check your connection and try again.',
    ],
    [
      'resetPassword',
      'VALIDATION_ERROR',
      400,
      'Invalid Link',
      'This password reset link is invalid or expired.',
    ],
    [
      'resetPassword',
      'RATE_LIMIT_EXCEEDED',
      429,
      'Reset Failed',
      'Too many requests. Please wait a moment and try again.',
    ],
  ] as const)(
    'maps %s %s failures to the localized destructive toast',
    async (scope, code, status, title, description) => {
      const { result } = renderHook(() => useAuthSubmission(scope));

      await act(async () => {
        await result.current.submit(async () => {
          throw new ApiError(code, 'Raw server failure', { status });
        });
      });

      expect(result.current.isSubmitting).toBe(false);
      expect(toastMock).toHaveBeenCalledWith({
        title,
        description,
        variant: 'destructive',
      });
      expect(JSON.stringify(toastMock.mock.calls)).not.toContain('Raw server failure');
    }
  );

  it('does not toast login failures and propagates unexpected errors', async () => {
    const { result } = renderHook(() => useAuthSubmission('login'));

    await act(async () => {
      await expect(
        result.current.submit(async () => {
          throw new ApiError('UNAUTHORIZED', 'Invalid email or password', { status: 401 });
        })
      ).rejects.toThrow('Invalid email or password');
    });
    expect(result.current.isSubmitting).toBe(false);
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('wires aria-busy while pending and makes the form Ctrl+Enter shortcut scoped', async () => {
    const pending = deferred<void>();
    const action = vi.fn(() => pending.promise);
    render(
      <SubmissionFormHarness
        options={{ keyboardSubmit: true }}
        action={action}
      />
    );
    const form = document.querySelector('form');
    const input = screen.getByLabelText('Email');
    expect(form).not.toHaveAttribute('aria-busy');

    fireEvent.keyDown(document.body, { key: 'Enter', ctrlKey: true });
    expect(action).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(action).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true });
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(form).toHaveAttribute('aria-busy', 'true');

    fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true });
    expect(action).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve();
    });
    await waitFor(() => expect(form).not.toHaveAttribute('aria-busy'));
  });

  it('supports Cmd+Enter when the shortcut is enabled', async () => {
    const action = vi.fn(async () => {});
    render(
      <SubmissionFormHarness
        options={{ keyboardSubmit: true }}
        action={action}
      />
    );

    fireEvent.keyDown(screen.getByLabelText('Email'), { key: 'Enter', metaKey: true });
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
  });

  it('ignores the shortcut unless the form opts into keyboard submission', () => {
    const action = vi.fn(async () => {});
    render(<SubmissionFormHarness action={action} />);

    fireEvent.keyDown(screen.getByLabelText('Email'), { key: 'Enter', ctrlKey: true });

    expect(action).not.toHaveBeenCalled();
  });

  it('ignores key events already handled by an inner control', () => {
    const action = vi.fn(async () => {});
    render(
      <SubmissionFormHarness
        options={{ keyboardSubmit: true }}
        action={action}
      />
    );

    const input = screen.getByLabelText('Email');
    const event = createEvent.keyDown(input, { key: 'Enter', ctrlKey: true });
    event.preventDefault();
    fireEvent(input, event);

    expect(action).not.toHaveBeenCalled();
  });
});
