import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { refreshMock, pushMock } = vi.hoisted(() => ({ refreshMock: vi.fn(), pushMock: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock, push: pushMock }),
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
  addresses: [
    {
      id: '550e8400-e29b-41d4-a716-446655440001',
      address: 'Calle 1',
      directions: 'Portón verde',
      isDefault: true,
    },
  ],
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
        data: {
          customer: {
            ...customer,
            addresses: [
              {
                ...customer.addresses[0],
                address: 'Calle 2',
                directions: 'New directions',
              },
            ],
          },
        },
      });
    }) as never;

    render(<CustomerEditButton customer={customer} />);

    await user.click(screen.getByRole('button', { name: 'edit' }));
    expect(await screen.findByLabelText(/^fullName/)).toHaveValue('Ana');
    expect(screen.getByLabelText(/phone/)).toHaveValue('5491111111111');
    expect(screen.getByLabelText(/^address/)).toHaveValue('Calle 1');
    expect(screen.getByLabelText(/^directions/)).toHaveValue('Portón verde');

    await user.clear(screen.getByLabelText(/^address/));
    await user.type(screen.getByLabelText(/^address/), 'Calle 2');
    await user.clear(screen.getByLabelText(/^directions/));
    await user.type(screen.getByLabelText(/^directions/), 'New directions');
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
      addresses: [
        {
          id: customer.addresses[0].id,
          address: 'Calle 2',
          directions: 'New directions',
          isDefault: true,
        },
      ],
    });
  });

  it('offers merging persisted duplicate customers from the detail edit flow', async () => {
    const user = userEvent.setup();
    const existing = {
      id: 'c-existing',
      name: 'Ana Real',
      phoneNumber: '5491111111111',
      addresses: [],
    };
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        return jsonResponse({ success: true, data: { csrf_token: 'token' } });
      }
      return jsonResponse(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Phone number already belongs to an existing customer',
            details: { existingCustomerId: existing.id, customer: existing },
          },
        },
        false
      );
    }) as never;

    render(<CustomerEditButton customer={customer} />);

    await user.click(screen.getByRole('button', { name: 'edit' }));
    await user.clear(await screen.findByLabelText(/phone/));
    await user.type(screen.getByLabelText(/phone/), '5491111111111');
    await user.click(screen.getByRole('button', { name: 'save' }));

    await user.click(await screen.findByRole('button', { name: 'mergeFromForm' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'title' })).toBeInTheDocument();
  });
});
