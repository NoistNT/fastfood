import type { ProductCatalogItem } from '@/modules/products/types';

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mutateJsonMock, toastMock } = vi.hoisted(() => ({
  mutateJsonMock: vi.fn(),
  toastMock: vi.fn(),
}));

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) => {
    const full = namespace ? `${namespace}.${key}` : key;
    return values ? `${full}:${JSON.stringify(values)}` : full;
  },
}));

vi.mock('@/modules/core/hooks/use-toast', () => ({
  toast: toastMock,
}));

vi.mock('@/modules/core/lib/api-client', () => ({
  mutateJson: mutateJsonMock,
}));

import { ProductFormSheet } from '@/modules/dashboard/components/product-form-sheet';

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
);

const ingredients = [
  { id: 2, name: 'Cheese', unit: 'g' },
  { id: 1, name: 'Bread', unit: 'unit' },
  { id: 3, name: 'Tomato', unit: 'kg' },
];

const product: ProductCatalogItem = {
  id: 7,
  name: 'Pizza',
  description: 'Cheesy',
  price: '12.50',
  available: true,
  ingredients: ['Cheese'],
  ingredientIds: [2],
};

describe('ProductFormSheet', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mutateJsonMock.mockResolvedValue({});
  });

  it('edits ingredients in the A–Z picker, keeps selected chips pinned, and saves the committed draft', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const onSuccess = vi.fn();
    render(
      <ProductFormSheet
        open
        onOpenChange={onOpenChange}
        product={product}
        ingredients={ingredients}
        onSuccess={onSuccess}
      />
    );

    let dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Features.dashboard.products.form.editProductTitle')
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Features.dashboard.products.form.name')).toHaveValue(
      'Pizza'
    );
    expect(within(dialog).getByLabelText('Features.dashboard.products.form.price')).toHaveValue(
      12.5
    );
    expect(
      within(dialog).getByLabelText('Features.dashboard.products.form.description')
    ).toHaveValue('Cheesy');
    expect(within(dialog).getByRole('switch')).toBeChecked();
    expect(
      within(dialog).getByText('Features.dashboard.products.form.ingredientsSelected:{"count":1}')
    ).toBeInTheDocument();
    expect(within(dialog).getByText('Cheese')).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.products.form.editIngredients',
      })
    );
    dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Features.dashboard.products.picker.title')
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText('Features.dashboard.products.form.ingredientsHint')
    ).toBeInTheDocument();

    const pickerCheckboxes = () => within(dialog).getAllByRole('checkbox');
    expect(pickerCheckboxes()).toHaveLength(3);
    const labels = pickerCheckboxes().map((checkbox) => checkbox.closest('label'));
    expect(labels[0]).toHaveTextContent('Bread');
    expect(labels[1]).toHaveTextContent('Cheese');
    expect(labels[2]).toHaveTextContent('Tomato');
    expect(labels[0]).toHaveTextContent('unit');
    expect(labels[1]).toHaveTextContent('g');
    expect(labels[1]).toHaveClass('min-h-12');
    expect(pickerCheckboxes()[1]).toBeChecked();

    const removeCheese = within(dialog).getByRole('button', {
      name: 'Features.dashboard.products.picker.remove:{"name":"Cheese"}',
    });
    expect(removeCheese).toHaveClass('min-h-11');
    expect(
      within(dialog).getByText('Features.dashboard.products.form.ingredientsSelected:{"count":1}')
    ).toBeInTheDocument();

    const search = within(dialog).getByRole('searchbox', {
      name: 'Features.dashboard.products.form.ingredientsSearch',
    });
    fireEvent.change(search, { target: { value: 'tom' } });
    expect(pickerCheckboxes()).toHaveLength(1);
    expect(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.products.picker.remove:{"name":"Cheese"}',
      })
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.products.picker.remove:{"name":"Cheese"}',
      })
    );
    expect(pickerCheckboxes()[0]).not.toBeChecked();
    expect(
      within(dialog).getByText('Features.dashboard.products.form.ingredientsSelected:{"count":0}')
    ).toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'zzz' } });
    expect(
      within(dialog).getByText('Features.dashboard.products.form.ingredientsNoMatches')
    ).toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'tom' } });
    await user.click(within(dialog).getByLabelText(/Tomato/));
    expect(pickerCheckboxes()[0]).toBeChecked();
    expect(
      within(dialog).getByText('Features.dashboard.products.form.ingredientsSelected:{"count":1}')
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('button', { name: 'Features.dashboard.products.picker.done' })
    );
    dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Features.dashboard.products.form.editProductTitle')
    ).toBeInTheDocument();
    expect(within(dialog).getByText('Tomato')).toBeInTheDocument();
    expect(within(dialog).queryByText('Cheese')).not.toBeInTheDocument();
    expect(
      within(dialog).getByText('Features.dashboard.products.form.ingredientsSelected:{"count":1}')
    ).toBeInTheDocument();
    expect(mutateJsonMock).not.toHaveBeenCalled();

    await user.click(
      within(dialog).getByRole('button', { name: 'Features.dashboard.products.form.save' })
    );
    await waitFor(() =>
      expect(mutateJsonMock).toHaveBeenCalledWith(
        '/api/products/7',
        expect.objectContaining({
          method: 'PATCH',
          json: {
            name: 'Pizza',
            description: 'Cheesy',
            price: '12.50',
            available: true,
            ingredientIds: [3],
          },
        })
      )
    );
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(onSuccess).toHaveBeenCalled();
    expect(toastMock).toHaveBeenCalledWith({
      title: 'Features.dashboard.products.toast.updated',
    });
  });

  it('discards picker changes through Cancel, Escape, and close while keeping the form draft', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <ProductFormSheet
        open
        onOpenChange={onOpenChange}
        product={product}
        ingredients={ingredients}
        onSuccess={vi.fn()}
      />
    );

    let dialog = await screen.findByRole('dialog');
    const openPicker = async () => {
      await user.click(
        within(dialog).getByRole('button', {
          name: 'Features.dashboard.products.form.editIngredients',
        })
      );
      dialog = await screen.findByRole('dialog');
      return dialog;
    };
    const expectFormUnchanged = () => {
      expect(
        within(dialog).getByText('Features.dashboard.products.form.editProductTitle')
      ).toBeInTheDocument();
      expect(within(dialog).getByText('Cheese')).toBeInTheDocument();
      expect(
        within(dialog).getByText('Features.dashboard.products.form.ingredientsSelected:{"count":1}')
      ).toBeInTheDocument();
    };

    await openPicker();
    await user.click(within(dialog).getByLabelText(/Bread/));
    await user.click(
      within(dialog).getByRole('button', { name: 'Features.dashboard.products.form.cancel' })
    );
    expectFormUnchanged();

    await openPicker();
    await user.click(within(dialog).getByLabelText(/Bread/));
    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    await waitFor(() =>
      expect(
        within(screen.getByRole('dialog')).getByText(
          'Features.dashboard.products.form.editProductTitle'
        )
      ).toBeInTheDocument()
    );
    dialog = screen.getByRole('dialog');
    expectFormUnchanged();
    expect(onOpenChange).not.toHaveBeenCalled();

    await openPicker();
    await user.click(within(dialog).getByLabelText(/Bread/));
    await user.click(within(dialog).getByRole('button', { name: 'Components.common.close' }));
    await waitFor(() =>
      expect(
        within(screen.getByRole('dialog')).getByText(
          'Features.dashboard.products.form.editProductTitle'
        )
      ).toBeInTheDocument()
    );
    dialog = screen.getByRole('dialog');
    expectFormUnchanged();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('starts add-product with no ingredients, validates the form, and POSTs the chosen ingredients', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const onSuccess = vi.fn();
    render(
      <ProductFormSheet
        open
        onOpenChange={onOpenChange}
        ingredients={ingredients}
        onSuccess={onSuccess}
      />
    );

    let dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Features.dashboard.products.form.addProductTitle')
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText('Features.dashboard.products.form.noIngredientsSelected')
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.products.form.addIngredients',
      })
    );
    dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByLabelText(/Bread/));
    await user.click(within(dialog).getByLabelText(/Cheese/));
    await user.click(
      within(dialog).getByRole('button', { name: 'Features.dashboard.products.picker.done' })
    );

    dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Bread')).toBeInTheDocument();
    expect(within(dialog).getByText('Cheese')).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.products.form.editIngredients',
      })
    ).toBeInTheDocument();

    const name = within(dialog).getByLabelText('Features.dashboard.products.form.name');
    const price = within(dialog).getByLabelText('Features.dashboard.products.form.price');
    await user.type(name, '   ');
    await user.type(price, '10');
    await user.click(
      within(dialog).getByRole('button', { name: 'Features.dashboard.products.form.save' })
    );
    expect(
      await within(dialog).findByText('Features.dashboard.products.form.nameRequired')
    ).toBeInTheDocument();
    expect(mutateJsonMock).not.toHaveBeenCalled();

    fireEvent.change(name, { target: { value: 'a'.repeat(121) } });
    await user.click(
      within(dialog).getByRole('button', { name: 'Features.dashboard.products.form.save' })
    );
    expect(
      await within(dialog).findByText('Features.dashboard.products.form.nameTooLong')
    ).toBeInTheDocument();
    expect(mutateJsonMock).not.toHaveBeenCalled();

    fireEvent.change(name, { target: { value: 'Wrap' } });
    await user.click(
      within(dialog).getByRole('button', { name: 'Features.dashboard.products.form.save' })
    );
    await waitFor(() =>
      expect(mutateJsonMock).toHaveBeenCalledWith(
        '/api/products',
        expect.objectContaining({
          method: 'POST',
          json: expect.objectContaining({
            name: 'Wrap',
            price: '10',
            ingredientIds: [1, 2],
          }),
        })
      )
    );
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(onSuccess).toHaveBeenCalled();
    expect(toastMock).toHaveBeenCalledWith({
      title: 'Features.dashboard.products.toast.created',
    });
  });

  it('shows the empty ingredient catalog copy in the picker', async () => {
    const user = userEvent.setup();
    render(
      <ProductFormSheet
        open
        onOpenChange={vi.fn()}
        ingredients={[]}
        onSuccess={vi.fn()}
      />
    );
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.products.form.addIngredients',
      })
    );
    expect(
      within(dialog).getByText('Features.dashboard.products.form.ingredientsEmpty')
    ).toBeInTheDocument();
  });

  it('locks sheet dismissal while a save is pending and closes after success', async () => {
    const user = userEvent.setup();
    let resolveSubmit!: (value: unknown) => void;
    mutateJsonMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSubmit = resolve;
        })
    );
    const onOpenChange = vi.fn();
    const onSuccess = vi.fn();
    render(
      <ProductFormSheet
        open
        onOpenChange={onOpenChange}
        ingredients={[]}
        onSuccess={onSuccess}
      />
    );

    const dialog = await screen.findByRole('dialog');
    await user.type(
      within(dialog).getByLabelText('Features.dashboard.products.form.name'),
      'Burger'
    );
    await user.type(within(dialog).getByLabelText('Features.dashboard.products.form.price'), '10');
    await user.click(
      within(dialog).getByRole('button', { name: 'Features.dashboard.products.form.save' })
    );
    await waitFor(() => expect(mutateJsonMock).toHaveBeenCalled());
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-busy', 'true');
    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Components.common.close' })
    ).toBeDisabled();

    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    expect(onOpenChange).not.toHaveBeenCalled();

    resolveSubmit({});
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(onSuccess).toHaveBeenCalled();
  });
});
