import { defineConfig, devices } from '@playwright/test';

import { createE2EServerEnv, isVisualTestRun } from '@/e2e/environment';

const visualFixedClock = isVisualTestRun() || Boolean(process.env.VISUAL_FIXED_NOW);

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  // Visual regression testing configuration
  expect: {
    toHaveScreenshot: {
      // An acceptable ratio of pixels that are different to the total amount of pixels
      threshold: 0.3,
      // An acceptable amount of pixels that could be different
      maxDiffPixels: 1000,
    },
  },
  projects: [
    {
      name: 'setup',
      testMatch: /auth\.setup\.ts$/,
    },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testMatch: /.*\.spec\.ts$/,
      testIgnore: 'e2e/visual/**/*',
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
      testMatch: /.*\.spec\.ts$/,
      testIgnore: 'e2e/visual/**/*',
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
      testMatch: /.*\.spec\.ts$/,
      testIgnore: 'e2e/visual/**/*',
    },
    // Visual regression tests only run on chromium for consistency; they reuse
    // one admin login per run through the setup project's storage state.
    {
      name: 'visual',
      testDir: './e2e/visual',
      dependencies: ['setup'],
      use: {
        ...devices['Desktop Chrome'],
        storageState: 'e2e/.auth/admin.json',
        timezoneId: 'UTC',
      },
    },
  ],
  webServer: {
    // Prefer the dev branch DB (seeded) for local E2E runs; fall back to `next start`
    // (mock DB_URL from CI) when no local env file is present.
    command: '[ -f .env.development ] && dotenv -e .env.development -- next start || next start',
    port: 3000,
    reuseExistingServer: true,
    // Test-only server env comes from e2e/environment.ts: blank Upstash keeps
    // the in-memory limiter deterministic, and explicit auth overrides keep
    // login-heavy specs/retries under the lockout (production guard preserved).
    env: createE2EServerEnv({ visual: visualFixedClock }),
  },
});
