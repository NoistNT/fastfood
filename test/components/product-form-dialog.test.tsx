import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/modules/core/hooks/use-toast', () => ({
  toast: vi.fn(),
}));

import { ProductFormDialog } from '@/modules/dashboard/components/product-form-dialog';

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
);

function jsonResponse(payload: unknown, ok = true) {
  return Promise.resolve({
    ok,
    json: () => Promise.resolve(payload),
  });
}

describe('ProductFormDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('ignores dismissals while a save is pending and closes after success', async () => {
    const user = userEvent.setup();
    let resolveSubmit!: (value: unknown) => void;
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        return jsonResponse({ success: true, data: { csrf_token: 'token' } });
      }
      return new Promise((resolve) => {
        resolveSubmit = resolve;
      });
    }) as never;
    const onOpenChange = vi.fn();
    const onSuccess = vi.fn();

    render(
      <ProductFormDialog
        open
        onOpenChange={onOpenChange}
        ingredients={[]}
        onSuccess={onSuccess}
      />
    );

    await user.type(await screen.findByLabelText('name'), 'Burger');
    await user.type(screen.getByLabelText('price'), '10');
    expect(screen.getByRole('switch', { name: 'available' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'save' }));
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());

    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'close' }));
    expect(onOpenChange).not.toHaveBeenCalled();

    resolveSubmit(jsonResponse({ success: true, data: {} }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(onSuccess).toHaveBeenCalled();
  });

  it('keeps the dialog open after a failed save and allows dismissal once saving resets', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        return jsonResponse({ success: true, data: { csrf_token: 'token' } });
      }
      return jsonResponse({ error: { message: 'Nope' } }, false);
    }) as never;
    const onOpenChange = vi.fn();
    const onSuccess = vi.fn();

    render(
      <ProductFormDialog
        open
        onOpenChange={onOpenChange}
        ingredients={[]}
        onSuccess={onSuccess}
      />
    );

    await user.type(await screen.findByLabelText('name'), 'Burger');
    await user.type(screen.getByLabelText('price'), '10');
    await user.click(screen.getByRole('button', { name: 'save' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'save' })).toBeEnabled());

    expect(onOpenChange).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'close' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
  it('rejects whitespace-only names and localized over-length names on the client', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    global.fetch = fetchMock as never;

    render(
      <ProductFormDialog
        open
        onOpenChange={vi.fn()}
        ingredients={[]}
        onSuccess={vi.fn()}
      />
    );

    const name = await screen.findByLabelText('name');
    const price = screen.getByLabelText('price');
    await user.type(name, '   ');
    await user.type(price, '10');
    await user.click(screen.getByRole('button', { name: 'save' }));
    expect(await screen.findByText('nameRequired')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(name, { target: { value: 'a'.repeat(121) } });
    await user.click(screen.getByRole('button', { name: 'save' }));
    expect(await screen.findByText('nameTooLong')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('renders the responsive dialog shell, ingredient fieldset, selected count, and touch-sized rows', async () => {
    const user = userEvent.setup();
    render(
      <ProductFormDialog
        open
        onOpenChange={vi.fn()}
        ingredients={[
          { id: 1, name: 'Cheese', unit: 'g' },
          { id: 2, name: 'Bun', unit: 'unit' },
        ]}
        onSuccess={vi.fn()}
      />
    );

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveClass(
      'max-w-[calc(100%-2rem)]',
      'sm:max-w-2xl',
      'flex-col',
      'overflow-hidden'
    );
    expect(screen.getByRole('group', { name: 'ingredients' })).toBeInTheDocument();
    expect(screen.getByText('ingredientsSelected')).toBeInTheDocument();
    const cheese = screen.getByLabelText(/Cheese/);
    await user.click(cheese);
    expect(cheese).toBeChecked();
    expect(cheese.closest('label')).toHaveClass('min-h-11');
    expect(screen.getByRole('button', { name: 'save' })).toBeInTheDocument();
  });
});
