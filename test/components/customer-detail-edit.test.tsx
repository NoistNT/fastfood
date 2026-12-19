import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { refreshMock } = vi.hoisted(() => ({ refreshMock: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/modules/core/hooks/use-toast', () => ({
  toast: vi.fn(),
}));

import { CustomerEditButton } from '@/modules/dashboard/components/customer-edit-button';

function jsonResponse(payload: unknown, ok = true) {
  return Promise.resolve({
    ok,
    json: () => Promise.resolve(payload),
  });
}

const customer = {
  id: 'c1',
  name: 'Ana',
  phoneNumber: '5491111111111',
  address: 'Calle 1',
  notes: null,
};

describe('CustomerEditButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('opens the prefilled edit dialog and refreshes the page after saving', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        return jsonResponse({ success: true, data: { csrf_token: 'token' } });
      }
      return jsonResponse({
        success: true,
        data: { customer: { ...customer, address: 'Calle 2' } },
      });
    }) as never;

    render(<CustomerEditButton customer={customer} />);

    await user.click(screen.getByRole('button', { name: 'edit' }));
    expect(await screen.findByLabelText('fullName')).toHaveValue('Ana');
    expect(screen.getByLabelText('phone')).toHaveValue('5491111111111');
    expect(screen.getByLabelText('address')).toHaveValue('Calle 1');
    expect(screen.getByLabelText('notes')).toHaveValue('');

    await user.clear(screen.getByLabelText('address'));
    await user.type(screen.getByLabelText('address'), 'Calle 2');
    await user.type(screen.getByLabelText('notes'), 'New note');
    await user.click(screen.getByRole('button', { name: 'save' }));

    await waitFor(() => expect(refreshMock).toHaveBeenCalled());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const [url, init] = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([requestUrl]) => String(requestUrl) === '/api/customers/c1/edit'
    ) as [string, RequestInit];
    expect(url).toBe('/api/customers/c1/edit');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toMatchObject({
      name: 'Ana',
      address: 'Calle 2',
      notes: 'New note',
    });
  });
});
