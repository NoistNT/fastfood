import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
}));

vi.mock('next-intl', async () => {
  const { createTestTranslator } = await import('@/test/utils/message-resolver');
  return { useTranslations: createTestTranslator };
});

vi.mock('@/modules/auth/context/auth-context', () => ({
  useAuth: () => ({
    user: {
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      roles: [{ id: 1, name: 'admin', description: 'Administrator' }],
    },
  }),
}));

import DashboardSidebar from '@/modules/dashboard/components/sidebar';

describe('DashboardSidebar accessibility', () => {
  it('names the brand home link with the visible FastFood Operations name', () => {
    render(<DashboardSidebar />);

    const brand = screen.getByRole('link', { name: 'FastFood Operations dashboard' });
    expect(brand).toHaveAttribute('href', '/dashboard');
  });

  it('labels the sidebar navigation and marks the active route current', () => {
    render(<DashboardSidebar />);

    expect(
      screen.getAllByRole('navigation', { name: 'Dashboard navigation' }).length
    ).toBeGreaterThan(0);
    const activeLinks = screen
      .getByRole('navigation', { name: 'Dashboard navigation' })
      .querySelectorAll('[aria-current="page"]');
    expect(activeLinks.length).toBeGreaterThan(0);
  });
});
