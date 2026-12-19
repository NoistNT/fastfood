import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const pathnameState = vi.hoisted(() => ({ value: '/dashboard/orders/new' }));

vi.mock('next/navigation', () => ({
  usePathname: () => pathnameState.value,
}));

vi.mock('next-intl', async () => {
  const en = (await import('@/messages/en.json')).default as Record<string, unknown>;
  function resolve(namespace: string, key: string): string {
    const full = `${namespace}.${key}`;
    const value = full.split('.').reduce<unknown>((node, segment) => {
      if (node && typeof node === 'object' && segment in node) {
        return (node as Record<string, unknown>)[segment];
      }
      return undefined;
    }, en);
    return typeof value === 'string' ? value : full;
  }
  return {
    useTranslations: (namespace: string) => (key: string, values?: Record<string, string>) => {
      let text = resolve(namespace, key);
      for (const [name, replacement] of Object.entries(values ?? {})) {
        text = text.replace(`{${name}}`, replacement);
      }
      return text;
    },
  };
});

vi.mock('@/modules/auth/context/auth-context', () => ({
  useAuth: () => ({ user: null }),
}));

import DashboardHeader from '@/modules/dashboard/components/header';

describe('DashboardHeader breadcrumbs', () => {
  it('labels the breadcrumb nav distinctly, marks the current crumb, and avoids duplicate parent crumb', () => {
    pathnameState.value = '/dashboard/orders/new';
    render(<DashboardHeader />);

    const nav = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(nav).toBeInTheDocument();
    expect(
      screen.queryByRole('navigation', { name: 'Dashboard navigation' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Orders' })).toHaveAttribute(
      'href',
      '/dashboard/orders'
    );
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard');

    const current = nav.querySelectorAll('[aria-current="page"]');
    expect(current.length).toBeGreaterThan(0);
    for (const crumb of current) {
      expect(crumb).toHaveTextContent('New order');
    }
  });

  it('shows a single current crumb for top-level sections', () => {
    pathnameState.value = '/dashboard/orders';
    render(<DashboardHeader />);

    const nav = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(screen.queryByRole('link', { name: 'Back to Orders' })).not.toBeInTheDocument();
    expect(nav.querySelectorAll('[aria-current="page"]').length).toBeGreaterThan(0);
    for (const crumb of nav.querySelectorAll('[aria-current="page"]')) {
      expect(crumb).toHaveTextContent('Orders');
    }
  });

  it('marks Dashboard current on the root dashboard route', () => {
    pathnameState.value = '/dashboard';
    render(<DashboardHeader />);

    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
  });
});
