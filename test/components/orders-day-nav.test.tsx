import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

import { OrdersDayNav } from '@/modules/dashboard/components/orders-day-nav';
import { getOrdersDayPopoverGeometry } from '@/modules/dashboard/orders-day-calendar';

describe('OrdersDayNav', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('navigates to previous/next day and disables next on today', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <OrdersDayNav
        selectedDay="2026-12-19"
        todayKey="2026-12-20"
        isAdmin={false}
      />
    );

    await user.click(screen.getByRole('button', { name: 'previousDay' }));
    expect(pushMock).toHaveBeenLastCalledWith('/dashboard/orders?date=2026-12-18', {
      scroll: false,
    });

    await user.click(screen.getByRole('button', { name: 'nextDay' }));
    expect(pushMock).toHaveBeenLastCalledWith('/dashboard/orders', {
      scroll: false,
    });

    rerender(
      <OrdersDayNav
        selectedDay="2026-12-20"
        todayKey="2026-12-20"
        isAdmin={false}
      />
    );
    expect(screen.getByRole('button', { name: 'nextDay' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'today' })).not.toBeInTheDocument();
  });

  it('preserves the active board filter query when navigating days', async () => {
    const user = userEvent.setup();
    render(
      <OrdersDayNav
        selectedDay="2026-12-19"
        todayKey="2026-12-20"
        isAdmin={false}
        filters={{ status: 'preparing', source: 'all', attention: 'missing_fee' }}
      />
    );

    await user.click(screen.getByRole('button', { name: 'previousDay' }));
    expect(pushMock).toHaveBeenLastCalledWith(
      '/dashboard/orders?date=2026-12-18&status=preparing&attention=missing_fee',
      { scroll: false }
    );

    await user.click(screen.getByRole('button', { name: 'today' }));
    expect(pushMock).toHaveBeenLastCalledWith(
      '/dashboard/orders?status=preparing&attention=missing_fee',
      { scroll: false }
    );
  });

  it('offers a Today shortcut to the canonical orders route', async () => {
    const user = userEvent.setup();
    render(
      <OrdersDayNav
        selectedDay="2026-12-18"
        todayKey="2026-12-20"
        isAdmin={false}
      />
    );

    await user.click(screen.getByRole('button', { name: 'today' }));
    expect(pushMock).toHaveBeenCalledWith('/dashboard/orders', { scroll: false });
  });

  it('shows the admin history link inside the calendar popover only for admins', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <OrdersDayNav
        selectedDay="2026-12-20"
        todayKey="2026-12-20"
        isAdmin={false}
      />
    );

    await user.click(screen.getByRole('button', { name: /selectDay/ }));
    await waitFor(() => expect(document.querySelector('[data-slot="calendar"]')).not.toBeNull());
    expect(screen.queryByRole('link', { name: 'historyLink' })).not.toBeInTheDocument();

    rerender(
      <OrdersDayNav
        selectedDay="2026-12-20"
        todayKey="2026-12-20"
        isAdmin
      />
    );
    const historyLink = await screen.findByRole('link', { name: 'historyLink' });
    expect(historyLink).toHaveAttribute('href', '/dashboard/orders/history');
    expect(historyLink).toHaveAttribute('data-slot', 'inline-link');
  });

  it('selects a calendar day and disables future dates', async () => {
    const user = userEvent.setup();
    render(
      <OrdersDayNav
        selectedDay="2026-12-18"
        todayKey="2026-12-20"
        isAdmin={false}
      />
    );

    await user.click(screen.getByRole('button', { name: /selectDay/ }));
    const previousDate = new Date(2026, 11, 17, 12).toLocaleDateString();
    let previousDay: HTMLButtonElement | null = null;
    await waitFor(() => {
      previousDay = document.querySelector<HTMLButtonElement>(
        `[data-slot="calendar"] button[data-day="${previousDate}"]`
      );
      expect(previousDay).not.toBeNull();
    });
    if (!previousDay) throw new Error('Expected previous calendar day to be rendered');
    await user.click(previousDay);
    expect(pushMock).toHaveBeenLastCalledWith('/dashboard/orders?date=2026-12-17', {
      scroll: false,
    });

    await user.click(screen.getByRole('button', { name: /selectDay/ }));
    const futureDate = new Date(2026, 11, 21, 12).toLocaleDateString();
    let futureDay: HTMLButtonElement | null = null;
    await waitFor(() => {
      futureDay = document.querySelector<HTMLButtonElement>(
        `[data-slot="calendar"] button[data-day="${futureDate}"]`
      );
      expect(futureDay).not.toBeNull();
    });
    if (!futureDay) throw new Error('Expected future calendar day to be rendered');
    expect(futureDay).toBeDisabled();
  });

  it('reserves popover geometry for the month week count and admin history link', () => {
    expect(getOrdersDayPopoverGeometry('2026-02-15', 'en', false)).toEqual({
      width: 248,
      height: 248,
    });
    expect(getOrdersDayPopoverGeometry('2026-12-15', 'en', false)).toEqual({
      width: 248,
      height: 288,
    });
    expect(getOrdersDayPopoverGeometry('2026-08-15', 'en', false)).toEqual({
      width: 248,
      height: 328,
    });
    expect(getOrdersDayPopoverGeometry('2026-12-15', 'en', true)).toEqual({
      width: 248,
      height: 337,
    });
    expect(getOrdersDayPopoverGeometry('2026-02-15', 'es', false)).toEqual({
      width: 248,
      height: 288,
    });
  });
});
