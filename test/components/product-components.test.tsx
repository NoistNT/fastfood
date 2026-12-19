import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: (namespace: string) => (key: string, values?: Record<string, unknown>) => {
    const resolve = (source: unknown, path: string[]) =>
      path.reduce<unknown>((current, part) => (current as Record<string, unknown>)[part], source);
    const value = resolve(en, [...namespace.split('.'), ...key.split('.')]);
    let message = typeof value === 'string' ? value : `${namespace}.${key}`;
    for (const [name, replacement] of Object.entries(values ?? {})) {
      message = message.replaceAll(`{${name}}`, String(replacement));
    }
    return message;
  },
}));

import en from '@/messages/en.json';
import { ProductDescription } from '@/modules/dashboard/components/product-description';
import { ProductIngredients } from '@/modules/dashboard/components/product-ingredients';

describe('ProductDescription', () => {
  it('renders short descriptions inline without opening a popover', () => {
    render(<ProductDescription description="Crispy fries" />);
    expect(screen.getByText('Crispy fries')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('opens the full long description in a popover', async () => {
    const user = userEvent.setup();
    const longDescription =
      'A very long product description that should be truncated in the table until opened.';
    render(<ProductDescription description={longDescription} />);

    const trigger = screen.getByRole('button', {
      name: `${longDescription} — ${en.Features.dashboard.products.viewDescription}`,
    });
    expect(trigger).toHaveAccessibleName(expect.stringContaining(longDescription));
    await user.click(trigger);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(longDescription)).toBeInTheDocument();
  });
});

describe('ProductIngredients', () => {
  it('opens the full ingredient list from the +N chip', async () => {
    const user = userEvent.setup();
    render(<ProductIngredients ingredients={['Meat', 'Cheese', 'Bread', 'Lettuce']} />);

    expect(screen.queryByText('Lettuce')).not.toBeInTheDocument();
    const overflowLabel = en.Features.dashboard.products.ingredientsOverflow.replace(
      '{count}',
      '2'
    );
    await user.click(screen.getByRole('button', { name: overflowLabel }));

    expect(await screen.findByText('Lettuce')).toBeInTheDocument();
    expect(screen.getByText('Bread')).toBeInTheDocument();
  });
});
