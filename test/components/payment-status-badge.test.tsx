import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

import { PaymentStatusBadge } from '@/modules/orders/components/payment-status-badge';
import { PAYMENT_METHOD, PAYMENT_STATUS } from '@/modules/orders/types';

describe('PaymentStatusBadge', () => {
  it('renders unpaid with the ember-tinted chip and link dot', () => {
    const { container, unmount } = render(
      <PaymentStatusBadge
        status={PAYMENT_STATUS.UNPAID}
        method={null}
      />
    );
    const badge = container.querySelector('[data-slot="badge"]');
    expect(badge).toHaveClass(
      'border-primary/40',
      'bg-primary/10',
      'text-foreground',
      'dark:border-primary/35',
      'dark:bg-primary/15'
    );
    const dot = badge?.querySelector('span[aria-hidden="true"]');
    expect(dot).toHaveClass('bg-link');
    expect(badge).toHaveTextContent('unpaid');
    unmount();
  });

  it('renders paid with the success chip and green dot', () => {
    const { container } = render(
      <PaymentStatusBadge
        status={PAYMENT_STATUS.PAID}
        method={PAYMENT_METHOD.CASH}
      />
    );
    const badge = container.querySelector('[data-slot="badge"]');
    expect(badge).toHaveClass(
      'border-success/40',
      'bg-success/10',
      'dark:border-success/35',
      'dark:bg-success/15'
    );
    const dot = badge?.querySelector('span[aria-hidden="true"]');
    expect(dot).toHaveClass('bg-success');
    expect(badge).toHaveTextContent('paid · cash');
  });
});
