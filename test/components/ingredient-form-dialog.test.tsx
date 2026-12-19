import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { refreshMock, mutateJsonMock, toastMock } = vi.hoisted(() => ({
  refreshMock: vi.fn(),
  mutateJsonMock: vi.fn(),
  toastMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    namespace ? `${namespace}.${key}` : key,
}));

vi.mock('@/modules/core/hooks/use-toast', () => ({
  toast: toastMock,
}));

vi.mock('@/modules/core/lib/api-client', () => ({
  mutateJson: mutateJsonMock,
}));

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
);

import { IngredientFormDialog } from '@/modules/dashboard/components/ingredient-form-dialog';

function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('IngredientFormDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('blocks dismissal while saving and closes after success', async () => {
    const user = userEvent.setup();
    const pending = deferred<unknown>();
    mutateJsonMock.mockReturnValue(pending.promise);
    const onOpenChange = vi.fn();

    render(
      <IngredientFormDialog
        open
        onOpenChange={onOpenChange}
      />
    );

    await user.type(
      screen.getByLabelText('Features.dashboard.inventory.inventoryTable.form.name'),
      'Tomato'
    );
    await user.type(
      screen.getByLabelText('Features.dashboard.inventory.inventoryTable.form.unit'),
      'kg'
    );
    await user.type(
      screen.getByLabelText('Features.dashboard.inventory.inventoryTable.form.price'),
      '1.00'
    );
    await user.click(
      screen.getByRole('button', {
        name: 'Features.dashboard.inventory.inventoryTable.form.save',
      })
    );
    await waitFor(() => expect(mutateJsonMock).toHaveBeenCalled());

    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Components.common.close' }));
    expect(onOpenChange).not.toHaveBeenCalled();

    pending.resolve({});
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(toastMock).toHaveBeenCalledWith({
      title: 'Features.dashboard.inventory.toast.created',
    });
    expect(refreshMock).toHaveBeenCalled();
  });

  it('keeps the dialog open after a failed save', async () => {
    const user = userEvent.setup();
    mutateJsonMock.mockRejectedValue(new Error('Nope'));
    const onOpenChange = vi.fn();

    render(
      <IngredientFormDialog
        open
        onOpenChange={onOpenChange}
      />
    );

    await user.type(
      screen.getByLabelText('Features.dashboard.inventory.inventoryTable.form.name'),
      'Tomato'
    );
    await user.type(
      screen.getByLabelText('Features.dashboard.inventory.inventoryTable.form.unit'),
      'kg'
    );
    await user.type(
      screen.getByLabelText('Features.dashboard.inventory.inventoryTable.form.price'),
      '1.00'
    );
    await user.click(
      screen.getByRole('button', {
        name: 'Features.dashboard.inventory.inventoryTable.form.save',
      })
    );

    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith({
        title: 'Features.dashboard.inventory.inventoryTable.form.saveFailed',
        description: 'Nope',
        variant: 'destructive',
      })
    );
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', {
        name: 'Features.dashboard.inventory.inventoryTable.form.save',
      })
    ).toBeEnabled();
  });
});
