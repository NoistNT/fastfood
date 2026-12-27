import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

import { DemoBanner } from '@/modules/core/components/demo-banner';

describe('DemoBanner', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('renders nothing outside demo mode', async () => {
    vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', '');
    expect(await DemoBanner()).toBeNull();
  });

  it('renders the info strip with a tinted tag in demo mode', async () => {
    vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', 'true');
    const banner = await DemoBanner();
    expect(banner).not.toBeNull();
    const { container } = render(banner);
    const note = screen.getByRole('note', { name: 'demoBanner.title' });
    expect(note).toHaveClass('border-info/20', 'bg-info/10');
    const title = screen.getByText('demoBanner.title');
    expect(title.closest('span')).toHaveClass('border-info/30', 'bg-card', 'text-info');
    expect(title.closest('span')?.querySelector('span[aria-hidden="true"]')).toHaveClass('bg-info');
    expect(screen.getByText('demoBanner.description').closest('p')).toHaveClass(
      'text-muted-foreground'
    );
    expect(container.querySelector('[role="note"]')).toBe(note);
  });
});
