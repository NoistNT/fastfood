import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

describe('OrdersDayNav lazy popover content', () => {
  it('focuses the first calendar control when lazy popover content mounts after a keyboard open', async () => {
    let releaseContent: () => void = () => {};
    const contentGate = new Promise<void>((resolve) => {
      releaseContent = resolve;
    });
    vi.doMock('@/modules/dashboard/components/orders-day-popover-content', async () => {
      await contentGate;
      return vi.importActual('@/modules/dashboard/components/orders-day-popover-content');
    });
    const { OrdersDayNav } = await import('@/modules/dashboard/components/orders-day-nav');

    const user = userEvent.setup();
    render(
      <OrdersDayNav
        selectedDay="2026-08-15"
        todayKey="2026-08-20"
        isAdmin
      />
    );

    await user.tab();
    await user.tab();
    const trigger = screen.getByRole('button', { name: /selectDay/ });
    expect(trigger).toHaveFocus();
    await user.keyboard('{Enter}');

    const container = await waitFor(() => {
      const element = document.querySelector<HTMLElement>('[data-slot="popover-content"]');
      if (!element) throw new Error('Popover content not mounted');
      return element;
    });
    expect(document.querySelector('[data-slot="calendar"]')).toBeNull();
    expect(document.activeElement).toBe(container);

    const placeholder = container.firstElementChild;
    expect(placeholder).not.toBeNull();
    expect(placeholder).toHaveAttribute('aria-hidden', 'true');
    expect(placeholder).toHaveStyle({ width: '248px', height: '377px' });
    expect(placeholder?.querySelector('button, a, input, select, textarea, [tabindex]')).toBeNull();

    releaseContent();
    const firstCalendarControl = await waitFor(() => {
      const control = document.querySelector<HTMLElement>('[data-slot="calendar"] button');
      if (!control) throw new Error('Calendar not mounted');
      expect(document.activeElement).toBe(control);
      return control;
    });
    expect(firstCalendarControl).toBeInTheDocument();
    expect(placeholder).not.toBeInTheDocument();
  });
});
