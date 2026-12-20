import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

import { SkipToContent } from '@/modules/core/components/skip-to-content';

describe('SkipToContent', () => {
  it('focuses the main content region instead of the body', () => {
    render(
      <>
        <SkipToContent />
        <main
          id="main-content"
          tabIndex={-1}
        >
          <h1>Page title</h1>
          <button type="button">Content action</button>
        </main>
      </>
    );

    const skipLink = screen.getByRole('link', { name: 'skipToContent' });
    const main = document.getElementById('main-content') as HTMLElement;
    expect(main).toHaveAttribute('tabindex', '-1');

    fireEvent.click(skipLink);

    expect(main).toHaveFocus();
    expect(document.getElementById('main-content')).toBe(main);
  });

  it('blurs on Escape', () => {
    render(
      <>
        <SkipToContent />
        <main
          id="main-content"
          tabIndex={-1}
        />
      </>
    );
    const skipLink = screen.getByRole('link', { name: 'skipToContent' });
    skipLink.focus();
    fireEvent.keyDown(skipLink, { key: 'Escape' });
    expect(skipLink).not.toHaveFocus();
  });
});
