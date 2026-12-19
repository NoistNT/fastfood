import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl/server', () => ({
  getTranslations: async (namespace: string) => (key: string) => `${namespace}.${key}`,
}));

import NotFound from '@/app/not-found';

describe('Not found page', () => {
  it('renders a localized main landmark with a keyboard-focusable home link', async () => {
    render(await NotFound());

    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main-content');
    expect(main).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Components.errors.notFound.title'
    );
    expect(screen.getByText('Components.errors.notFound.description')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Components.errors.notFound.goHome' })).toHaveAttribute(
      'href',
      '/dashboard'
    );
  });
});
