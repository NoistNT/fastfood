import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import {
  createE2EServerEnv,
  E2E_RATE_LIMIT_MAX,
  isE2EDatabaseEnabled,
  isVisualTestRun,
  resolveVisualFixedNow,
  shouldUseVisualFixedClock,
  VISUAL_FIXED_NOW,
} from '@/e2e/environment';

describe('E2E environment contract', () => {
  it('pins the shared visual clock to the baseline timestamp', () => {
    expect(VISUAL_FIXED_NOW).toBe('2026-01-15T15:00:00.000Z');
    expect(new Date(VISUAL_FIXED_NOW).toISOString()).toBe(VISUAL_FIXED_NOW);
  });

  describe('resolveVisualFixedNow', () => {
    it('defaults to the shared visual clock when unset or blank', () => {
      expect(resolveVisualFixedNow({})).toBe(VISUAL_FIXED_NOW);
      expect(resolveVisualFixedNow({ VISUAL_FIXED_NOW: '   ' })).toBe(VISUAL_FIXED_NOW);
    });

    it('preserves an explicit valid fixed clock', () => {
      expect(resolveVisualFixedNow({ VISUAL_FIXED_NOW: ' 2026-02-01T10:00:00.000Z ' })).toBe(
        '2026-02-01T10:00:00.000Z'
      );
    });

    it('rejects an invalid fixed clock', () => {
      expect(() => resolveVisualFixedNow({ VISUAL_FIXED_NOW: 'not-a-date' })).toThrow(
        /VISUAL_FIXED_NOW is not a valid date: not-a-date/
      );
    });
  });

  describe('createE2EServerEnv', () => {
    it('blanks Upstash and raises auth limits with defaults', () => {
      expect(createE2EServerEnv({ env: {} })).toEqual({
        UPSTASH_REDIS_REST_URL: '',
        UPSTASH_REDIS_REST_TOKEN: '',
        E2E_AUTH_RATE_LIMIT_MAX: E2E_RATE_LIMIT_MAX,
        E2E_AUTH_IP_RATE_LIMIT_MAX: E2E_RATE_LIMIT_MAX,
        E2E_LOGIN_USER_RATE_LIMIT_MAX: E2E_RATE_LIMIT_MAX,
      });
    });

    it('preserves explicit rate-limit overrides and never forwards secrets', () => {
      const env = createE2EServerEnv({
        env: {
          E2E_AUTH_RATE_LIMIT_MAX: '42',
          UPSTASH_REDIS_REST_URL: 'https://example.upstash.io',
          DB_URL: 'postgresql://secret',
          SESSION_SECRET: 'secret',
        },
      });
      expect(env.E2E_AUTH_RATE_LIMIT_MAX).toBe('42');
      expect(env.E2E_AUTH_IP_RATE_LIMIT_MAX).toBe(E2E_RATE_LIMIT_MAX);
      expect(env.UPSTASH_REDIS_REST_URL).toBe('');
      expect(Object.keys(env).sort()).toEqual([
        'E2E_AUTH_IP_RATE_LIMIT_MAX',
        'E2E_AUTH_RATE_LIMIT_MAX',
        'E2E_LOGIN_USER_RATE_LIMIT_MAX',
        'UPSTASH_REDIS_REST_TOKEN',
        'UPSTASH_REDIS_REST_URL',
      ]);
    });

    it('adds the fixed visual clock only for visual runs', () => {
      const defaultEnv = createE2EServerEnv({ env: {} });
      expect(defaultEnv.VISUAL_FIXED_NOW).toBeUndefined();

      const visualEnv = createE2EServerEnv({ visual: true, env: {} });
      expect(visualEnv.VISUAL_FIXED_NOW).toBe(VISUAL_FIXED_NOW);

      const overrideEnv = createE2EServerEnv({
        visual: true,
        env: { VISUAL_FIXED_NOW: '2026-03-01T00:00:00.000Z' },
      });
      expect(overrideEnv.VISUAL_FIXED_NOW).toBe('2026-03-01T00:00:00.000Z');
    });

    it('keeps production auth limits untouched', () => {
      const env = createE2EServerEnv({
        visual: true,
        env: { VERCEL_ENV: 'production' },
      });
      expect(env).toEqual({
        UPSTASH_REDIS_REST_URL: '',
        UPSTASH_REDIS_REST_TOKEN: '',
        VISUAL_FIXED_NOW,
      });
    });
  });

  describe('isE2EDatabaseEnabled', () => {
    it('runs local-default journeys locally without E2E_DB_URL and skips them in CI', () => {
      expect(isE2EDatabaseEnabled('local-default', {})).toBe(true);
      expect(isE2EDatabaseEnabled('local-default', { CI: 'true' })).toBe(false);
      expect(isE2EDatabaseEnabled('local-default', { PLAYWRIGHT_CI: 'true' })).toBe(false);
      expect(isE2EDatabaseEnabled('local-default', { CI: 'true', E2E_DB_URL: 'true' })).toBe(true);
    });

    it('requires E2E_DB_URL for explicit seeded specs everywhere', () => {
      expect(isE2EDatabaseEnabled('explicit', {})).toBe(false);
      expect(isE2EDatabaseEnabled('explicit', { E2E_DB_URL: 'true' })).toBe(true);
      expect(isE2EDatabaseEnabled('explicit', { CI: 'true', E2E_DB_URL: 'true' })).toBe(true);
    });
  });

  describe('isVisualTestRun', () => {
    it('detects visual-only Playwright invocations', () => {
      expect(
        isVisualTestRun(['node', 'playwright', 'test', '--project=visual', '--update-snapshots'])
      ).toBe(true);
      expect(isVisualTestRun(['node', 'playwright', 'test', '--project', 'visual'])).toBe(true);
    });

    it('rejects mixed, other-project, or projectless invocations', () => {
      expect(isVisualTestRun(['node', 'playwright', 'test', '--project=chromium'])).toBe(false);
      expect(
        isVisualTestRun(['node', 'playwright', 'test', '--project=visual', '--project=chromium'])
      ).toBe(false);
      expect(isVisualTestRun(['node', 'playwright', 'test'])).toBe(false);
    });
  });

  describe('shouldUseVisualFixedClock', () => {
    it('enables the fixed clock for visual runs or explicit VISUAL_FIXED_NOW', () => {
      expect(
        shouldUseVisualFixedClock({}, ['node', 'playwright', 'test', '--project=visual'])
      ).toBe(true);
      expect(shouldUseVisualFixedClock({ VISUAL_FIXED_NOW: '2026-01-15T15:00:00.000Z' }, [])).toBe(
        true
      );
    });

    it('stays off for non-visual runs without VISUAL_FIXED_NOW', () => {
      expect(
        shouldUseVisualFixedClock({}, ['node', 'playwright', 'test', '--project=chromium'])
      ).toBe(false);
    });
  });

  it('builds visual CI in showcase demo mode to match the committed baselines', () => {
    const workflow = readFileSync('.github/workflows/visual-regression.yml', 'utf8');
    const visualJob = workflow.split(/^ {2}visual-regression:\r?\n/m)[1] ?? '';
    const jobEnv = visualJob.split(/^ {4}env:\r?\n/m)[1]?.split(/^ {4}steps:\r?\n/m)[0] ?? '';

    expect(jobEnv).toMatch(/^ {6}NEXT_PUBLIC_DEMO_MODE:\s*['"]?true['"]?\s*$/m);
  });
});
