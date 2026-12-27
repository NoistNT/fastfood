# FastFood — Environments & External Configuration Runbook

> **Never paste real credentials, tokens, or connection strings into this file.**
> Document _names and locations_ only; actual values live in `.env*` files,
> Vercel, GitHub Actions secrets, or Neon.

Single source of truth for every external service, secret, and environment
variable this project depends on. Use this to bootstrap after a long break, to
rotate secrets, or to figure out _where_ any given value lives.

> **Security:** never commit real secrets. Local values go in `.env.*` files
> (gitignored); shared values go in the provider dashboard (Vercel) or GitHub
> Actions secrets. Example files `.env.development.example` / `.env.production.example`
> are tracked.

---

## 1. Environment matrix

| Environment       | Where it runs                        | Database (Neon branch)             | Primary config location       |
| ----------------- | ------------------------------------ | ---------------------------------- | ----------------------------- |
| Local dev         | `pnpm dev` on your machine           | `development`                      | `.env.development`            |
| Local prod sim    | `pnpm build && pnpm start`           | `production`                       | `.env.production`             |
| Vercel preview    | PR / push-to-dev deploy (vercel.app) | `development`                      | Vercel dashboard (preview)    |
| Vercel production | push to `main` (vercel.app)          | `production`                       | Vercel dashboard (production) |
| CI quality gates  | GitHub Actions `ci.yml`              | none (mock DB)                     | repo-level env in workflow    |
| CI E2E journey    | GitHub Actions `e2e-journey`         | `ci-e2e`                           | GitHub Actions secrets        |
| CI visual         | GitHub Actions `visual-regression`   | `ci-e2e` (seeded with fixed clock) | GitHub Actions secrets        |

---

## 2. Secrets & variables — exact names and where they live

### 2.1 Local (`.env.development` / `.env.production`)

Copy the matching example and fill in real values:

```bash
cp .env.development.example .env.development
cp .env.production.example .env.production
```

| Variable                        | Dev example (value type)                    | Notes                                                                                                                                            |
| ------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DB_URL`                        | Neon `development` branch connection string | `postgresql://user:pass@host:5432/db`                                                                                                            |
| `NEXT_PUBLIC_BASE_URL`          | `http://localhost:3000`                     | Must include scheme                                                                                                                              |
| `SESSION_SECRET`                | `openssl rand -base64 32`                   | Unique per environment; same value is required inside a given env (local, Vercel, CI must each pick one)                                         |
| `RESEND_API_KEY`                | `re_...`                                    | Optional; email notifications                                                                                                                    |
| `UPSTASH_REDIS_REST_URL`        | `https://...upstash.io`                     | Optional; separate instance per env                                                                                                              |
| `UPSTASH_REDIS_REST_TOKEN`      | token string                                | Optional; see §6 known gotchas (permissions)                                                                                                     |
| `NEXT_PUBLIC_CURRENCY`          | `USD`                                       | Optional; ISO 4217 money display                                                                                                                 |
| `NEXT_PUBLIC_BUSINESS_TIMEZONE` | `UTC`                                       | Optional; IANA business clock for day buckets + date display (forks override per shop, trunk stays UTC)                                          |
| `NEXT_PUBLIC_DEMO_MODE`         | `true` (showcase only)                      | Optional; banner + login quick-fill + per-IP mutation cap + no outbound email; leave unset for forks                                             |
| `VISUAL_FIXED_NOW`              | default in `e2e/environment.ts`             | Visual-test only; single constant consumed by `db:reset:visual`, the visual server/tests, and `scripts/visual-reset.ts`; never set in production |
| `E2E_AUTH_RATE_LIMIT_MAX`       | unset (E2E server: `createE2EServerEnv`)    | E2E server only; raises per-email login limit (default 5/10m); ignored when `VERCEL_ENV=production`; never set in production                     |
| `E2E_AUTH_IP_RATE_LIMIT_MAX`    | unset (E2E server: `createE2EServerEnv`)    | E2E server only; raises per-IP login limit (default 10/10m); ignored when `VERCEL_ENV=production`; never set in production                       |
| `E2E_LOGIN_USER_RATE_LIMIT_MAX` | unset (E2E server: `createE2EServerEnv`)    | E2E server only; raises per-user login limit (default 5/15m); ignored when `VERCEL_ENV=production`; never set in production                      |

`.env.test` is referenced by `pnpm test` (watcher) but not required — Vitest
runs fine without it.

### 2.2 Vercel dashboard (project: `fastfood`, org `team_PCKSsbuyWNTd9jhVYbPBfMly`)

Env vars for deployed previews/production are set in the **Vercel dashboard →
Project → Settings → Environment Variables**, NOT in workflow files. The CI
workflows use a mock `DB_URL` only to build/test; the deployed app reads its own
vars from Vercel.

| Variable                        | Preview (development) | Production               |
| ------------------------------- | --------------------- | ------------------------ |
| `DB_URL`                        | `development` branch  | `production` branch      |
| `NEXT_PUBLIC_BASE_URL`          | preview URL           | production domain        |
| `SESSION_SECRET`                | dev value             | unique prod value        |
| `RESEND_API_KEY`                | optional              | `re_...`                 |
| `UPSTASH_REDIS_REST_URL`        | optional dev instance | optional prod instance   |
| `UPSTASH_REDIS_REST_TOKEN`      | optional              | optional                 |
| `NEXT_PUBLIC_CURRENCY`          | `USD`                 | per-fork                 |
| `NEXT_PUBLIC_BUSINESS_TIMEZONE` | `UTC`                 | per-fork shop zone       |
| `NEXT_PUBLIC_DEMO_MODE`         | unset                 | unset (showcase: `true`) |

### 2.3 GitHub Actions secrets (repo → Settings → Secrets and variables → Actions)

Jobs without an `environment:` read repo-level secrets only. Jobs with
`environment: production` (`vercel-production.yml` `deploy-production` and
`monitoring.yml` `health-check`) can read both repo-level and production
environment secrets (environment secrets are additive); `vercel-preview.yml`
uses the repo-level Vercel secrets. The `production` environment currently has
no required reviewers, wait timer, or branch restrictions.

| Secret                          | Scope                    | Used by                                       | Purpose                                               |
| ------------------------------- | ------------------------ | --------------------------------------------- | ----------------------------------------------------- |
| `CI_E2E_DB_URL`                 | repo                     | `ci.yml` e2e-journey, `visual-regression.yml` | Neon `ci-e2e` branch connection string                |
| `CI_E2E_SESSION_SECRET`         | repo                     | `ci.yml` e2e-journey, `visual-regression.yml` | Session secret for the CI-started server              |
| `SHOWCASE_DB_URL`               | repo                     | `demo-reseed.yml`                             | Showcase Neon branch connection string (never dev/CI) |
| `VERCEL_TOKEN`                  | repo + `production` env  | `vercel-preview.yml`, `vercel-production.yml` | Vercel deploy token                                   |
| `VERCEL_ORG_ID`                 | repo + `production` env  | `vercel-preview.yml`, `vercel-production.yml` | `team_PCKSsbuyWNTd9jhVYbPBfMly`                       |
| `VERCEL_PROJECT_ID`             | repo + `production` env  | `vercel-preview.yml`, `vercel-production.yml` | `prj_cwSVtzXVCbCULvrM4t7Dq7WyQW2Q`                    |
| `RESEND_API_KEY`                | `production` environment | `monitoring.yml`, `vercel-production.yml`     | Alert/deploy emails                                   |
| `DEPLOYMENT_NOTIFICATION_EMAIL` | `production` environment | `monitoring.yml`, `vercel-production.yml`     | Recipient for alert/deploy emails                     |

Health monitoring also reads one repo **variable** (Settings → Secrets and
variables → Actions → Variables): `PRODUCTION_URL` = production base URL
(`https://fastfood-nt.vercel.app`) checked at `/api/health`.

### 2.4 Neon (PostgreSQL, 3 branches)

Neon project hosts three branches. Connection strings are per-branch (each has
its own hostname) and are managed in the **Neon dashboard**.

| Branch        | Parent      | Used by                                           | Notes                                        |
| ------------- | ----------- | ------------------------------------------------- | -------------------------------------------- |
| `production`  | —           | Vercel production, local prod sim                 | Canonical data                               |
| `development` | production  | Local dev, Vercel preview                         | Main dev branch for development work         |
| `ci-e2e`      | development | GitHub Actions `e2e-journey`, `visual-regression` | CI-owned scratch; wiped + reseeded every run |

> **Warning:** `scripts/sql/dev-reset.sql` **drops and recreates every table**,
> then the seed SQL re-inserts seed data. Never run them against a branch
> holding data you care about. Local `pnpm db:reset` resets the `development`
> branch to the showcase dataset (minimal + showcase); `pnpm db:reset:minimal`
> applies the minimal seed used by tests/CI/E2E/visual. `pnpm db:reset:visual`
> resets `development` to the minimal fixed-clock seed (see §5 Visual
> verification).

---

## 3. Bootstrap after a long break (from scratch)

1. **Install deps:** `pnpm install`
2. **Local env:** `cp .env.development.example .env.development`, fill in real
   values (§2.1). If you no longer have the values, pull them from the Neon
   dashboard (branch `development`) and generate a fresh `SESSION_SECRET` with
   `openssl rand -base64 32`.
3. **Local DB schema + seed:** run `pnpm db:reset` against whatever `DB_URL`
   points at (the shared seed runner applies reset + the default showcase
   dataset = minimal + showcase + a transactional invariant guard: expanded
   menu/inventory, 3 delivery drivers, history with actor/payment timelines).
   ⚠️ This resets the `development` branch to showcase data. For the minimal
   dataset used by tests/CI/E2E/visual run `pnpm db:reset:minimal` (the
   underlying SQL files remain available for Neon SQL Editor/manual execution,
   but the runner is preferred because it checks invariants before commit).
   `pnpm db:reset:showcase` remains an alias for `pnpm db:reset`.
   Showcase live (today) orders are the explicit `showcase_live_orders` VALUES
   table in `scripts/sql/showcase-seed.sql` (items in
   `showcase_live_order_items`); the long completed/cancelled tail is the
   generated `showcase_orders_seed` series in the same file.
4. **Run:** `pnpm dev` → http://localhost:3000
5. **Seeded logins** (passwords per seed: admin `AdminDemo2026`, staff `StaffDemo2026`; showcase seed adds delivery `DeliveryDemo2026`):
   | Role                                                                      | Email                                                           |
   | ------------------------------------------------------------------------- | --------------------------------------------------------------- |
   | admin                                                                     | `john.doe@example.com`                                          |
   | staff                                                                     | `bob.brown@example.com`                                         |
   | delivery (showcase seed)                                                  | `dana.driver@example.com` (also `leo.driver@` / `maya.driver@`) |
   | Seeded customer contacts (Jane Smith, Alice Johnson) have no credentials. |
6. **CI:** no action needed — workflows run on push/PR. If `e2e-journey` shows
   skipped, the two CI secrets (§2.3) are missing or the `ci-e2e` Neon branch
   doesn't exist.
7. **Deploys:** Vercel deploys previews on PR/push-to-dev and production on
   push-to-`main`. Check the Vercel dashboard for build logs.

---

## 4. Secret rotation

| Secret                     | Regenerate with                    | Must update in                                                                             |
| -------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------ |
| `SESSION_SECRET`           | `openssl rand -base64 32`          | `.env.development`, `.env.production`, Vercel preview+prod, GitHub `CI_E2E_SESSION_SECRET` |
| `RESEND_API_KEY`           | Resend dashboard                   | `.env.*`, Vercel dashboard, GitHub `production` environment secret                         |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash console (recreate token)   | `.env.*`, Vercel dashboard                                                                 |
| `VERCEL_TOKEN`             | Vercel → Account Settings → Tokens | GitHub `VERCEL_TOKEN` (repo + `production` environment)                                    |
| Neon connection strings    | Reuse branch or create new branch  | Anywhere `DB_URL`/`CI_E2E_DB_URL`/`SHOWCASE_DB_URL` is set                                 |

---

## 5. Workflows reference

| Workflow file           | Triggers                                                   | Needs secrets / variables                                                                               |
| ----------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `ci.yml`                | push `main`/`dev`, PR to `main`/`dev`                      | `CI_E2E_DB_URL`, `CI_E2E_SESSION_SECRET` (for e2e-journey only)                                         |
| `vercel-preview.yml`    | push `dev`, PR to `main`/`dev`                             | `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`                                                    |
| `vercel-production.yml` | push `main`, `workflow_dispatch`                           | `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `RESEND_API_KEY`, `DEPLOYMENT_NOTIFICATION_EMAIL` |
| `demo-reseed.yml`       | cron every 6h, `workflow_dispatch`                         | `SHOWCASE_DB_URL` (showcase Neon branch only)                                                           |
| `labeler.yml`           | `pull_request_target` (opened/edited/reopened/synchronize) | none (area + type labels; Dependabot → `dependencies`)                                                  |
| `monitoring.yml`        | cron `*/30`, `workflow_dispatch`                           | `production` env: `RESEND_API_KEY`, `DEPLOYMENT_NOTIFICATION_EMAIL`; var: `PRODUCTION_URL`              |
| `security.yml`          | push/PR `main`/`dev`, weekly cron                          | none (runs `pnpm audit`)                                                                                |
| `visual-regression.yml` | `workflow_dispatch` (manual)                               | `CI_E2E_DB_URL`, `CI_E2E_SESSION_SECRET` (gated; seeds `ci-e2e` with `scripts/visual-reset.ts`)         |

`vercel-production.yml` `quality-gates` and `ci.yml` `quality-check` both call
the shared composite action `.github/actions/quality-gates` after checkout:
setup + chromium Playwright, lint/type-check, i18n check, unit tests, build,
server start/wait, and chromium E2E. `vercel-production.yml` passes
`performance: 'true'` to add the blocking Lighthouse performance audit
(`pnpm test:performance`, `lighthouserc.json`) against a production `next start`
on port 3100 (`/login` + `/forgot-password`). `e2e-journey` and
`visual-regression` share the `ci-shared-db` concurrency group with
`cancel-in-progress: false`
(queue, never cancel: one running + at most one pending; newer queued runs
replace older pending ones). E2E server steps run
`pnpm exec tsx scripts/start-e2e-server.ts` (`--visual` for visuals), which
applies the shared test-only env from `e2e/environment.ts`: blank Upstash plus
`E2E_*_RATE_LIMIT_MAX=1000` for login-heavy Playwright specs + retries, and
`VISUAL_FIXED_NOW` for visual runs. Production defaults stay unchanged and
`VERCEL_ENV=production` ignores the overrides in `lib/rate-limit.ts`.

`labeler.yml` runs on `pull_request_target` (opened/edited/reopened/synchronize)
without checking out PR code: `actions/labeler@v7` applies area labels from
`.github/labeler.yml` paths, and `actions/github-script@v9` derives type labels
from the Conventional Commit title prefix (`feat`, `fix`, `refactor`, `chore`,
`build`, `test`, `perf`, `docs` → `documentation`) plus `breaking` for `!:`
before the colon or `BREAKING CHANGE:`/`BREAKING-CHANGE:` in the body, removing
stale managed type labels (feat/fix/refactor/chore/build/test/perf/breaking);
`test` is preserved when changed files match `test/**` or `e2e/**`, and
`documentation` is never removed by the type script, while other
manual/area labels are untouched (managed type labels are workflow-owned).
Dependabot PRs (`app/dependabot` or `dependabot[bot]`)
skip type/area derivation and ensure `dependencies` is present, preserving
existing ecosystem labels. Public repositories block `pull_request_target` by
default: keep the repository Actions policy `Allow pull_request_target for PR
labeler` active (workflow path `.github/workflows/labeler.yml`, allowed event
`pull_request_target`; Settings → Actions → Policies, REST
`/repos/{owner}/{repo}/actions/policies`). A one-time backfill applied these
rules to existing merged PRs (skipping closed-unmerged PRs; release PRs got
type/breaking labels only).

### Visual verification (UI PRs)

UI PRs verify visual baselines against the deterministic fixed visual clock
(`VISUAL_FIXED_NOW` in `e2e/environment.ts`; never change it without updating
baselines), the bundled Inter/JetBrains Mono fonts (Tailwind `@theme inline`
font tokens resolve the `next/font` variables applied on `<body>`), and showcase
demo mode (`NEXT_PUBLIC_DEMO_MODE=true` renders the demo banner above `<main>`
and login quick-fill; the committed baselines include them), so local
fixed-clock and CI renders match. Page baselines capture the root
`[data-app-scroll]` frame through `appFrame(page)` (`e2e/helpers/visual.ts`)
instead of `<main>` so screenshots keep full-shell geometry
(sidebar/header/content) after the per-route landmark split. The same helper's
`visualRoutes` catalogue owns each route path, localized readiness contract,
and baseline names per viewport/locale for the visual specs. Next
inlines `NEXT_PUBLIC_*` into client bundles at build time, so the visual
workflow sets
`NEXT_PUBLIC_DEMO_MODE=true` at job level for both `pnpm build` and the
server. When a local worktree lacks a seeded `development` database (or you
want CI to verify the baselines), push the branch and dispatch the manual
workflow for it:

```bash
gh workflow run visual-regression.yml --ref <branch>
```

The workflow is gated on repository secrets `CI_E2E_DB_URL` +
`CI_E2E_SESSION_SECRET` (skipped honestly when absent), resets/seeds `ci-e2e`
with `scripts/visual-reset.ts` at the fixed clock, builds with
`NEXT_PUBLIC_DEMO_MODE=true` and starts the production server via
`scripts/start-e2e-server.ts --visual` (shared test-only env + fixed clock),
runs `pnpm test:visual:ci` without updating snapshots, and uploads visual
results. It queues in the `ci-shared-db` concurrency group.

When a visual run fails, `pnpm visual:diff [directory]` summarizes every
`*-expected.png`/`*-actual.png` pair under `test-results/` (or the given
directory) with dimensions, changed pixel count/ratio, changed-pixel bounding
box, and size mismatches; missing or corrupt artifacts are reported safely.

Local fixed-clock path (requires `.env.development` with a `development`
`DB_URL`; the reset recreates and seeds that DB):

1. Stop any running dev/prod server and remove `.next/cache` (`unstable_cache`
   and the dev overlay drift pixels); ensure a production build exists by
   running `NEXT_PUBLIC_DEMO_MODE=true pnpm build` — the production build reads
   `.env.production`, not `.env.development`, so pass the demo flag explicitly
   to match the baselines (or verify `.next/BUILD_ID` from such a production
   build — a `.next` from `pnpm dev` is not enough). Playwright reuses anything already
   listening on `:3000` (`reuseExistingServer`), so verify the port is free
   before regenerating — a reused dev server has no fixed clock and silently
   captures real-date data. Rebuild immediately before regenerating: a
   `.next` older than your latest code change regenerates stale baselines.
   After regenerating, sanity-check one unrelated snapshot (overview/reports
   shows the fixed Jan 15 date) before committing churn.
2. `pnpm db:reset:visual` — resets the `development` DB to the minimal seed
   shifted to the fixed visual clock. **This overwrites showcase data.**
3. `E2E_DB_URL=true pnpm test:visual` — updates baselines via Playwright's
   managed production `next start` (the visual project invocation enables the
   fixed server clock; `e2e/environment.ts` owns the shared timestamp);
   `E2E_DB_URL` enables `e2e/auth.setup.ts` and the seeded/auth visual specs
   (they skip without it). Copy/format changes can stay under Playwright's
   `maxDiffPixels` tolerance and leave a stale baseline passing; for affected
   copy/format refreshes delete the affected snapshot files before running
   `pnpm test:visual` (which passes `--update-snapshots`) so they regenerate,
   then inspect the changed images. Commit only intended `.ts-snapshots`
   changes.
4. Restore local showcase data afterward with `pnpm db:reset`.

---

## 6. Known gotchas

- **Upstash token permissions:** the rate limiter uses Lua scripts
  (`EVALSHA`). A read-only or restricted token fails with
  `NOPERM this user has no permissions to run the 'evalsha' command`. The code
  falls back to in-process memory rate limiting in that case (works, but is
  per-instance, not shared). Fix: recreate the Upstash token with full
  read/write/script permissions.
- **`production` environment has no protection rules.** `monitoring.yml` uses
  `environment: production` to read `RESEND_API_KEY` and
  `DEPLOYMENT_NOTIFICATION_EMAIL` on a schedule from `dev`; adding required
  reviewers, wait timers, or branch restrictions there would block or fail the
  monitor.
- **Vercel GitHub App is disconnected.** Preview comments on PRs come from the
  repo's own `vercel-preview.yml` (posted as `github-actions[bot]`), not from
  `vercel[bot]`. Deploys still happen through the `amondnet/vercel-action` +
  `VERCEL_TOKEN`/org/project secrets.
- **`scripts/sql/dev-reset.sql` is destructive** — it drops and recreates every
  table. Only run it (plus the seed SQL) on the `development` (local/preview) or
  `ci-e2e` branches. Locally `pnpm db:reset` resets to the showcase dataset
  (minimal + showcase; `pnpm db:reset:showcase` alias). Use
  `pnpm db:reset:minimal` for the minimal seed (tests/CI/E2E/visual),
  `pnpm db:reset:visual` for fixed-clock visual baselines (§5 Visual
  verification), or `pnpm exec tsx scripts/dev-reset-minimal.ts` with `DB_URL`
  directly.
- **Local `next start` loads `.env.production`:** production mode reads
  `.env.production` even when you pass `dotenv -e .env.development`, including
  any Upstash keys — rate limits then persist across server restarts. For
  local visual/E2E smoke runs, start through `pnpm exec tsx
scripts/start-e2e-server.ts` (add `--visual` for the fixed clock) so the
  shared test-only env blanks Upstash; `E2E_*_RATE_LIMIT_MAX` overrides live in
  `e2e/environment.ts`. When Playwright boots its managed `webServer` it uses
  the same shared env, and the visual suite authenticates once via
  `e2e/auth.setup.ts` and reuses one admin storage state from the setup project
  (`e2e/.auth/`, gitignored; requires `E2E_DB_URL`) instead of logging in per
  test. If an existing server is reused, blank the Upstash vars yourself.
- **E2E login rate limits:** auth defaults are 5 attempts/10m per email,
  10/10m per IP, and 5/15m per user; a full seeded E2E run logs in ~5 times
  and would hit the lockout on the first Playwright retry. The single source is
  `e2e/environment.ts` (`createE2EServerEnv` raises
  `E2E_AUTH_RATE_LIMIT_MAX`, `E2E_AUTH_IP_RATE_LIMIT_MAX`, and
  `E2E_LOGIN_USER_RATE_LIMIT_MAX` to `1000`; the Playwright-managed local
  `webServer` and CI `scripts/start-e2e-server.ts` both consume it). Production
  defaults are unchanged and `VERCEL_ENV=production` ignores the overrides;
  never set them on Vercel.
- **`.next/cache` keeps `unstable_cache` across DB resets/restarts:** after
  `pnpm db:reset` (or an E2E run that created orders), remove `.next/cache`
  before regenerating or verifying visual baselines.
- **External worktrees with symlinked `node_modules` break `pnpm build`:**
  Turbopack locates the workspace from the package root, so a worktree outside
  the repo with `node_modules` symlinked from another checkout can fail with
  `Could not find the Next.js package (next/package.json)` (and `pnpm exec`
  may trigger a dependency install). Keep worktrees inside the repo or run
  `pnpm install --frozen-lockfile` in the external worktree; don't symlink
  `node_modules` from another checkout.
- **`ci-e2e` branch is disposable** — `e2e-journey` and the manual
  `visual-regression` workflow seed it on every run, so it never accumulates
  state. If you need a fresh E2E DB, delete and recreate the Neon branch.
- **API routes have a 30s max duration** on Vercel (`vercel.json` functions
  config). Long-running queries may time out in production.
- **Repo deliberately has no logger/Sentry** for privacy. Server errors and
  warnings go through `logError()` (`lib/log-error.ts`) with curated scoped
  messages and allowlisted metadata only (no PII); `no-console` is enforced as
  an error in `app/api/**` and `lib/**` outside `lib/log-error.ts`. Health
  checks return 503 with a generic body when the database is unavailable.
