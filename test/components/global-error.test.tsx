import type * as React from 'react';

import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof React>();
  return {
    ...actual,
    useSyncExternalStore: (_subscribe: () => () => void, getSnapshot: () => string) =>
      getSnapshot(),
  };
});

import GlobalError from '@/app/global-error';

describe('Global error fallback', () => {
  afterEach(() => {
    document.documentElement.lang = '';
  });

  it('renders the localized fallback shell for non-Error throws instead of crashing', () => {
    const html = renderToString(
      <GlobalError
        error={'thrown string' as unknown as Error & { digest?: string }}
        reset={vi.fn()}
      />
    );

    expect(html).toContain('lang="en"');
    expect(html).toContain('Something went wrong');
    expect(html).toContain('Try again');
    expect(html).toContain('Go home');
    expect(html).toContain('id="main-content"');
  });

  it('follows the document language for Spanish fallbacks', () => {
    document.documentElement.lang = 'es-AR';
    const html = renderToString(
      <GlobalError
        error={new Error('boom')}
        reset={vi.fn()}
      />
    );

    expect(html).toContain('lang="es"');
    expect(html).toContain('Algo salió mal');
    expect(html).toContain('Intentar de nuevo');
  });

  it('uses navigator.language when the fallback document lang stayed on the default en', () => {
    document.documentElement.lang = 'en';
    const languageSpy = vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('es-AR');
    const html = renderToString(
      <GlobalError
        error={new Error('boom')}
        reset={vi.fn()}
      />
    );
    languageSpy.mockRestore();

    expect(html).toContain('lang="es"');
    expect(html).toContain('Algo salió mal');
  });
});
