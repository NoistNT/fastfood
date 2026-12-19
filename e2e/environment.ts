/**
 * Dependency-free E2E environment contract shared by Playwright, visual specs,
 * seed scripts, and CI servers. Server/test tooling only — never import from
 * client components.
 */

export const VISUAL_FIXED_NOW = '2026-01-15T15:00:00.000Z';

export const E2E_RATE_LIMIT_MAX = '1000';

const E2E_RATE_LIMIT_ENV_KEYS = [
  'E2E_AUTH_RATE_LIMIT_MAX',
  'E2E_AUTH_IP_RATE_LIMIT_MAX',
  'E2E_LOGIN_USER_RATE_LIMIT_MAX',
] as const;

const E2E_DB_ENV_KEY = 'E2E_DB_URL';
const CI_ENV_KEYS = ['CI', 'PLAYWRIGHT_CI'] as const;

type Env = Readonly<Record<string, string | undefined>>;

export function resolveVisualFixedNow(env: Env = process.env): string {
  const raw = env.VISUAL_FIXED_NOW?.trim();
  if (!raw) return VISUAL_FIXED_NOW;
  if (Number.isNaN(new Date(raw).getTime())) {
    throw new Error(`VISUAL_FIXED_NOW is not a valid date: ${raw}`);
  }
  return raw;
}

export interface E2EServerEnvOptions {
  env?: Env;
  visual?: boolean;
}

/**
 * Explicit test-only server overrides: blank Upstash so the in-memory limiter
 * is used, and raise auth limits for login-heavy specs/retries. Production
 * (`VERCEL_ENV=production`) keeps its default auth limits.
 */
export function createE2EServerEnv(options: E2EServerEnvOptions = {}): Record<string, string> {
  const source = options.env ?? process.env;
  const env: Record<string, string> = {
    UPSTASH_REDIS_REST_URL: '',
    UPSTASH_REDIS_REST_TOKEN: '',
  };
  if (source.VERCEL_ENV !== 'production') {
    for (const key of E2E_RATE_LIMIT_ENV_KEYS) {
      env[key] = source[key] ?? E2E_RATE_LIMIT_MAX;
    }
  }
  if (options.visual) {
    env.VISUAL_FIXED_NOW = resolveVisualFixedNow(source);
  }
  return env;
}

function isCI(env: Env): boolean {
  return CI_ENV_KEYS.some((key) => Boolean(env[key]));
}

export type E2EDatabaseMode = 'local-default' | 'explicit';

/**
 * One database gate for E2E specs. Admin/user journeys default to the local
 * seeded dev DB and skip in CI unless E2E_DB_URL opts in; visual specs and the
 * admin auth setup require E2E_DB_URL everywhere.
 */
export function isE2EDatabaseEnabled(
  mode: E2EDatabaseMode = 'local-default',
  env: Env = process.env
): boolean {
  if (env[E2E_DB_ENV_KEY]) return true;
  return mode === 'local-default' && !isCI(env);
}

export function isVisualTestRun(argv: readonly string[] = process.argv): boolean {
  const projects: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--project') {
      const value = argv[index + 1];
      if (value && !value.startsWith('-')) {
        projects.push(value);
        index += 1;
      }
    } else if (arg.startsWith('--project=')) {
      projects.push(arg.slice('--project='.length));
    }
  }
  return projects.length > 0 && projects.every((project) => project === 'visual');
}

export function shouldUseVisualFixedClock(
  env: Env = process.env,
  argv: readonly string[] = process.argv
): boolean {
  return isVisualTestRun(argv) || Boolean(env.VISUAL_FIXED_NOW);
}
