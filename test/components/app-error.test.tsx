import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

import ErrorPage from '@/app/error';

describe('App error boundary', () => {
  it('renders the fallback for non-Error throws instead of a blank screen', () => {
    render(
      <ErrorPage
        error={'thrown string' as unknown as Error & { digest?: string }}
        reset={vi.fn()}
      />
    );

    expect(screen.getByRole('heading', { name: 'Components.errors.general.title' })).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Components.errors.general.tryAgain' })
    ).toBeVisible();
    expect(document.getElementById('main-content')).toBeInTheDocument();
  });
});
