import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: (namespace: string) => (key: string, values?: Record<string, unknown>) => {
    if (key === 'ingredientsOverflow') return `Show all ingredients (+${values?.count} more)`;
    return `${namespace}.${key}`;
  },
}));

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
      name: new RegExp(`${longDescription}`),
    });
    expect(trigger).toHaveAccessibleName(new RegExp('Features.dashboard.products.viewDescription'));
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
    await user.click(
      screen.getByRole('button', {
        name: 'Show all ingredients (+2 more)',
      })
    );

    expect(await screen.findByText('Lettuce')).toBeInTheDocument();
    expect(screen.getByText('Bread')).toBeInTheDocument();
  });
});
