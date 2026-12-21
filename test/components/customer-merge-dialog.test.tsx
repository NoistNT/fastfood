import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, params?: Record<string, string>) => {
    if (key === 'description' && params?.name) return `Merge ${params.name}`;
    return key;
  },
}));

vi.mock('@/modules/core/hooks/use-toast', () => ({
  toast: vi.fn(),
}));

import { CustomerMergeDialog } from '@/modules/dashboard/components/customer-merge-dialog';
import { toast } from '@/modules/core/hooks/use-toast';

const loser = {
  id: 'loser-1',
  name: 'Ana Dupe',
  phoneNumber: null,
  addresses: [],
};

function jsonResponse(payload: unknown, ok = true) {
  return Promise.resolve({
    ok,
    json: () => Promise.resolve(payload),
  });
}

const candidate = {
  id: 'winner-1',
  name: 'Ana Real',
  phoneNumber: '5491111111111',
  addresses: [{ id: 'a1', address: 'Calle 1', directions: 'Portón verde', isDefault: true }],
};

describe('CustomerMergeDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('clears a stale preview and blocks confirm while reloading', async () => {
    const user = userEvent.setup();
    let resolvePreview!: (value: unknown) => void;
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/csrf') {
        return jsonResponse({ success: true, data: { csrf_token: 'token' } });
      }
      if (url.startsWith('/api/customers/search')) {
        return jsonResponse({ data: { customers: [candidate] } });
      }
      return new Promise((resolve) => {
        resolvePreview = resolve;
      });
    }) as never;
    const onOpenChange = vi.fn();

    render(
      <CustomerMergeDialog
        open
        onOpenChange={onOpenChange}
        loser={loser}
        onSuccess={vi.fn()}
      />
    );

    await user.type(await screen.findByPlaceholderText('searchPlaceholder'), 'Ana');
    expect(await screen.findByText('Ana Real')).toBeInTheDocument();
    const searchCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(([url]) =>
      String(url).startsWith('/api/customers/search')
    );
    expect(searchCall?.[1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({ query: 'Ana' }),
    });
    await user.click(await screen.findByRole('button', { name: 'select' }));
    await waitFor(() =>
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/customers/merge?'),
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      )
    );

    expect(screen.getByRole('button', { name: 'confirm' })).toBeDisabled();

    resolvePreview(
      jsonResponse({
        data: {
          winner: { id: 'winner-1', name: 'Ana Real' },
          loser: { id: 'loser-1', name: 'Ana Dupe' },
          ordersMoving: 2,
          fieldsFilling: ['addresses'],
        },
      })
    );
    await waitFor(() => expect(screen.getByRole('button', { name: 'confirm' })).toBeEnabled());
  });

  it('routes cancel through the busy guard', async () => {
    const user = userEvent.setup();
    let resolveMerge!: (value: unknown) => void;
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/csrf') {
        return jsonResponse({ success: true, data: { csrf_token: 'token' } });
      }
      if (url.startsWith('/api/customers/search')) {
        return jsonResponse({ data: { customers: [candidate] } });
      }
      if (url.startsWith('/api/customers/merge?')) {
        return jsonResponse({
          data: {
            winner: { id: 'winner-1', name: 'Ana Real' },
            loser: { id: 'loser-1', name: 'Ana Dupe' },
            ordersMoving: 0,
            fieldsFilling: [],
          },
        });
      }
      return new Promise((resolve) => {
        resolveMerge = resolve;
      });
    }) as never;
    const onOpenChange = vi.fn();
    const onSuccess = vi.fn();

    render(
      <CustomerMergeDialog
        open
        onOpenChange={onOpenChange}
        loser={loser}
        onSuccess={onSuccess}
      />
    );

    await user.type(await screen.findByPlaceholderText('searchPlaceholder'), 'Ana');
    await user.click(await screen.findByRole('button', { name: 'select' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'confirm' })).toBeEnabled());

    await user.click(screen.getByRole('button', { name: 'confirm' }));
    await waitFor(() =>
      expect(global.fetch).toHaveBeenCalledWith('/api/customers/merge', expect.anything())
    );

    await user.click(screen.getByRole('button', { name: 'cancel' }));
    expect(onOpenChange).not.toHaveBeenCalled();

    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    expect(onOpenChange).not.toHaveBeenCalled();

    resolveMerge(jsonResponse({ success: true, data: { merged: {} } }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(onSuccess).toHaveBeenCalled();
  });

  it('keeps the merge dialog open when merging fails', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/csrf') {
        return jsonResponse({ success: true, data: { csrf_token: 'token' } });
      }
      if (url.startsWith('/api/customers/search')) {
        return jsonResponse({ data: { customers: [candidate] } });
      }
      if (url.startsWith('/api/customers/merge?')) {
        return jsonResponse({
          data: {
            winner: { id: 'winner-1', name: 'Ana Real' },
            loser: { id: 'loser-1', name: 'Ana Dupe' },
            ordersMoving: 0,
            fieldsFilling: [],
          },
        });
      }
      return jsonResponse({ error: { message: 'Nope' } }, false);
    }) as never;
    const onOpenChange = vi.fn();
    const onSuccess = vi.fn();

    render(
      <CustomerMergeDialog
        open
        onOpenChange={onOpenChange}
        loser={loser}
        onSuccess={onSuccess}
      />
    );

    await user.type(await screen.findByPlaceholderText('searchPlaceholder'), 'Ana');
    await user.click(await screen.findByRole('button', { name: 'select' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'confirm' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'confirm' }));

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({
        title: 'mergeFailed',
        description: 'Nope',
        variant: 'destructive',
      })
    );
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'confirm' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'cancel' })).toBeEnabled();
  });

  it('aborts an in-flight preview request on unmount', async () => {
    const user = userEvent.setup();
    let previewSignal: AbortSignal | undefined;
    global.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === '/api/csrf') {
        return jsonResponse({ success: true, data: { csrf_token: 'token' } });
      }
      if (url.startsWith('/api/customers/search')) {
        return jsonResponse({ data: { customers: [candidate] } });
      }
      if (url.startsWith('/api/customers/merge?')) {
        previewSignal = init?.signal ?? undefined;
        return new Promise(() => {});
      }
      return jsonResponse({ success: true, data: {} });
    }) as never;

    const { unmount } = render(
      <CustomerMergeDialog
        open
        onOpenChange={vi.fn()}
        loser={loser}
        onSuccess={vi.fn()}
      />
    );

    await user.type(await screen.findByPlaceholderText('searchPlaceholder'), 'Ana');
    await user.click(await screen.findByRole('button', { name: 'select' }));
    await waitFor(() => expect(previewSignal).toBeDefined());
    expect(previewSignal?.aborted).toBe(false);
    unmount();
    expect(previewSignal?.aborted).toBe(true);
  });

  it('aborts an in-flight search request on unmount', async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    global.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith('/api/customers/search')) {
        signal = init?.signal ?? undefined;
        return new Promise(() => {});
      }
      return jsonResponse({ success: true, data: {} });
    }) as never;

    const { unmount } = render(
      <CustomerMergeDialog
        open
        onOpenChange={vi.fn()}
        loser={loser}
        onSuccess={vi.fn()}
      />
    );

    await user.type(await screen.findByPlaceholderText('searchPlaceholder'), 'Ana');
    await waitFor(() => expect(signal).toBeDefined(), { timeout: 1500 });
    unmount();
    expect(signal?.aborted).toBe(true);
  });

  it('sends the raw search query body', async () => {
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith('/api/customers/search')) {
        return jsonResponse({ data: { customers: [candidate] } });
      }
      return jsonResponse({ success: true, data: {} });
    }) as never;

    render(
      <CustomerMergeDialog
        open
        onOpenChange={vi.fn()}
        loser={loser}
        onSuccess={vi.fn()}
      />
    );

    fireEvent.change(await screen.findByPlaceholderText('searchPlaceholder'), {
      target: { value: ' Ana ' },
    });
    expect(await screen.findByText('Ana Real')).toBeInTheDocument();
    const searchCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(([url]) =>
      String(url).startsWith('/api/customers/search')
    );
    expect(searchCall?.[1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({ query: ' Ana ' }),
    });
  });

  it('keeps previous candidates visible while a new search is pending', async () => {
    let resolveSecond!: (value: unknown) => void;
    let searchCalls = 0;
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith('/api/customers/search')) {
        searchCalls += 1;
        if (searchCalls === 1) {
          return jsonResponse({ data: { customers: [candidate] } });
        }
        return new Promise((resolve) => {
          resolveSecond = resolve;
        });
      }
      return jsonResponse({ success: true, data: {} });
    }) as never;

    render(
      <CustomerMergeDialog
        open
        onOpenChange={vi.fn()}
        loser={loser}
        onSuccess={vi.fn()}
      />
    );

    const input = await screen.findByPlaceholderText('searchPlaceholder');
    fireEvent.change(input, { target: { value: 'Ana' } });
    expect(await screen.findByText('Ana Real')).toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'Beto' } });
    await waitFor(() => expect(searchCalls).toBe(2), { timeout: 1500 });
    expect(screen.getByText('Ana Real')).toBeInTheDocument();
    expect(screen.getByText('searching')).toBeInTheDocument();

    resolveSecond(jsonResponse({ data: { customers: [] } }));
    await waitFor(() => expect(screen.queryByText('Ana Real')).not.toBeInTheDocument());
    expect(await screen.findByText('noMatches')).toBeInTheDocument();
  });
});
