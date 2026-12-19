import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: (namespace: string) => (key: string) => `${namespace}.${key}`,
}));

import NewOrderError from '@/app/dashboard/orders/new/error';

describe('New order route error fallback', () => {
  it('renders the localized catalog fallback for non-Error throws', () => {
    render(
      <NewOrderError
        error="thrown string"
        retry={vi.fn()}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Features.dashboard.intake.productsLoadFailed'
    );
    expect(screen.getByRole('button', { name: 'Features.dashboard.intake.retry' })).toBeVisible();
  });

  it('calls retry when the user retries', async () => {
    const user = userEvent.setup();
    const retry = vi.fn();

    render(
      <NewOrderError
        error={new Error('catalog unavailable')}
        retry={retry}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Features.dashboard.intake.retry' }));

    expect(retry).toHaveBeenCalledTimes(1);
  });
});
