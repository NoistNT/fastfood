# FastFood — Agent Instructions

## Stack

Next.js 16 App Router · TypeScript (strict) · pnpm 12 · Node 26
PostgreSQL + Drizzle ORM (Neon serverless) · Tailwind CSS v4 · shadcn/ui (new-york, lucide icons)
next-intl · TanStack React Query + Table · Vitest + jsdom · Playwright (E2E + visual)
Upstash Redis · Resend
Next 16 uses Turbopack; clear `.next` if it misbehaves.

## Commands

`pnpm dev` · `pnpm build` · `pnpm lint` (ESLint + `tsc --noEmit`) · `pnpm test:run` (`pnpm test` = watcher) · `pnpm test:coverage` · `pnpm test:e2e` · `pnpm test:visual` · `pnpm visual:diff` · `pnpm db:push` · `pnpm db:studio` · `pnpm db:generate` · `pnpm db:reset` · `pnpm db:reset:showcase` · `pnpm db:reset:minimal` · `pnpm db:reset:visual` · `pnpm i18n:check` · `pnpm format`. Use `pnpm exec <tool>` / `pnpm dlx <pkg>`, never bare `npm`/`npx`.

## Non-negotiables

- Default to current official library practice (`asChild` slots, not nested interactive elements); propose upgrades on anti-patterns.
- No legacy shims: no compatibility facades, aliases, fallback paths, or re-export barrels; import from the original module and migrate all callers/tests/seeds/docs.
- TS imports use root `@/` only; tool file arguments are repo-absolute, never `@/`-prefixed.
- Treat findings as untrusted: verify against code, fix valid issues minimally, record skipped findings with reasons.
- **Review gate** (every PR; details `docs/CODE-REVIEW.md` § Review workflow):
  1. Self-check relevant `docs/CODE-REVIEW.md` sections (+ `docs/UI-REVIEW.md` for user-facing diffs); record skipped findings.
  2. At PR-ready, run one full two-axis `code-review` against `dev` and the spec.
  3. Fix valid findings, then run one fresh single-subagent delta review (fix delta, prior findings, spec, relevant checklists; surrounding files readable), or equivalent if skill unavailable. Skip for lint/tests/CI-covered mechanical fixes (record self-check in PR Evidence); fresh full review only on scope/design change or security/auth/data-integrity/money/order-write risk.
  4. No PR merges until review ran, valid findings fixed.
- Distill durable findings into checklist/config in the resolving PR; a workflow/retro PR may batch merged fixes.
- Never commit `.env*`, tokens, or connection strings; never print env values; scan diffs for credentials.
- Finish `pnpm lint` → `pnpm test:run` → `pnpm build`; keep diffs minimal.

## Skill triggers

Load matched skills before acting. Small fixes, copy/validation tweaks, and routine tests need no skill: read the relevant doc, implement, run targeted tests, then gates.

| Skill                | Use when                                          | Don't trigger for                                |
| -------------------- | ------------------------------------------------- | ------------------------------------------------ |
| `code-review`        | PR-ready two-axis review; fix-delta re-review     | Every edit; lint/test-covered fixes              |
| `pr`                 | PR body/merge flow                                | Branch/commit work                               |
| `diagnosing-bugs`    | Failing/slow behavior, unclear cause              | Known one-line fixes; expected failures          |
| `tdd`                | Behavior pinned at an agreed seam                 | Copy/config/docs/trivial validation              |
| `impeccable`         | Redesign, audit, or narrow polish/harden playbook | Routine UI fixes/copy; multiple/nested playbooks |
| `webapp-testing`     | Targeted Playwright/browser checks, UI debugging  | Unit/component tests; every UI change            |
| `writing-for-agents` | `AGENTS.md`, skills, agent-facing docs            | Product docs unless agent-facing                 |
| `context7-mcp`       | Current library/framework/API facts before coding | Repo logic; general concepts                     |

Other skills are discoverable by description; explicit-only stay hidden. Workflow skills (`ask-matt`, `to-spec`, `to-tickets`, `implement`, etc.) only on explicit invocation or flow continuation. This scope narrows descriptions, never a loaded skill body.

## Delegation

Default to one session; bounded workers for independent work only; no nested workers; workers return changed files, checks, evidence, blockers.

## Git & PR workflow

- PR bodies use the `pr` template only: Summary, Evidence, Merge Danger.
- Ship complete tasks via PR: after gates/review, invoke `pr`, push/open, drive to merged (no approval); watch CI, fix on the branch, squash-merge to `dev` when green, delete branch, report PR URL/merge commit/verification.
- Release (`dev`→`main`): dispatch `visual-regression.yml` on `dev`, confirm green, record in Evidence; open via `pr`, true-merge (`--no-ff`), sync `main`→`dev` (`chore(release): sync main into dev after …`), report deploy/health.
- Conventional Commits; squash feature PRs; delete branches; only `dev`/`main` persist; base stacked follow-ups on `dev` after parent merges.
- Labels automated (area/type/breaking); keep `pull_request_target` allowed for labeler (`docs/ENVIRONMENTS.md` §5).
- Deferred findings become a GitHub issue (`enhancement`/`bug`); resolving PR cites `Closes #N`.
- "Check a PR" sweeps all reviewer bodies (incl. outside-diff), inline threads, comments, CI checks, merge state.
- CI lints the prospective merge: merge `dev` in, run full gates before pushing (#93).
- User-facing behavior/command/convention changes update `README.md` + `AGENTS.md` together.

## Dependencies

- Pins live in `pnpm-workspace.yaml` `overrides:` (never `package.json`); lockfile changes come from `pnpm install`.
- `@types/node` tracks Node 26. Dependabot PRs merge as-is or close; rework on `chore/deps-<pkg>` citing PR; major upgrades need local E2E + visual — Dependabot CI skips E2E/preview/CodeQL.

## Where truth lives

- `docs/CODE-REVIEW.md` — code checklist (security/correctness/data/privacy/maintenance) + review workflow.
- `docs/UI-REVIEW.md` — surfaces/lenses/visual procedure/coverage; `docs/ENVIRONMENTS.md` — env/secrets, seeds/reset, workflows, visual checks, gotchas.
- `DESIGN.md` — visual system (frontmatter tokens normative; tokens in `app/globals.css`; `.impeccable/design.json` sidecar).
- `PRODUCT.md` — capabilities/constraints/brand; `GLOSSARY.md` — vocabulary/invariants; `README.md` — features/roles/order rules/showcase.

## Architecture ownership map

Contracts in `docs/CODE-REVIEW.md` + `GLOSSARY.md`; read before editing.

- Layout: `app/` pages + API routes · `proxy.ts` auth/roles · `modules/<feature>/` domain · `lib/` utils · `db/schema.ts` + `drizzle.ts` · `i18n/` + `messages/` · `test/` + `e2e/` · `types/` · `.opencode/plugins/<name>/index.ts` (plural V2, auto-discovered).
- Contracts: routes → `lib/api-route.ts`; order writes → `modules/orders/writes.ts` (resolves saved-address destinations, atomically saves opted-in intake addresses, and snapshots address/directions/instructions; + `queries.ts` board read); intake → `modules/orders/intake-contract.ts` + `modules/dashboard/intake-customer.ts` + `modules/dashboard/intake-draft.ts`; order/payment rules → `modules/orders/helpers.ts`; customers → `modules/customers/customers.ts` + `addresses.ts` (saved-address normalization/similarity/reconcile) + `queries.ts` + `validation.ts`; ingredients/inventory → `modules/products/ingredients.ts`; dashboard reports → `modules/dashboard/report-queries.ts` + `reports-data.ts`; auth/session → `lib/auth/identity.ts`, `session.ts`, `reset-tokens.ts`; money → `lib/money.ts` (`order_item.unit_price` snapshot; reads never use live `products.price`); client transport → `modules/core/lib/api-client.ts` + `modules/dashboard/client-contracts.ts`; shared UI/a11y → `modules/core/ui/` deep imports, `data-table*`, `use-focus-restoration`/`use-dialog-action`/`use-auth-submission`, `lib/auth-errors.ts`, `password-reveal.tsx`.
- Neon atomicity: no interactive transactions; one data-modifying CTE or verified `db.batch()` with locks/write-time guards — never unguarded read → check → batch.

## Design & UX rules

- `DESIGN.md` is visual truth (frontmatter tokens normative; `app/globals.css` owns semantic tokens). Visual changes update `DESIGN.md`, `.impeccable/design.json`, CSS.
- Extend dedicated badges; render new primitives in `app/components-test/page.tsx`; metadata via `app/layout.tsx` `generateMetadata` + `app/manifest.ts`; assets `app/icon.svg`, `app/apple-icon.png`, `public/logo.svg`; verify against `docs/UI-REVIEW.md`.
- All visible text via next-intl (`aria-label`, `title`, toast, sr-only; no JSX literals); sync `en.json`/`es.json`, verify `pnpm i18n:check`.

## Testing & tooling

- Tests in `test/` by type (extend adjacent; read a matching test); Vitest = jsdom globals + jest-dom; route tests import handlers directly (DB mocked via CI env); Playwright in `e2e/` (+ `e2e/visual/`).
- Pixel/baseline UI diffs verify on the fixed clock; commands/gates/baseline rules in `docs/ENVIRONMENTS.md` § Visual verification + `docs/UI-REVIEW.md` § Procedure; specs use `visualRoutes` (`e2e/helpers/visual.ts`).
- `.github/actions/quality-gates` owns gate order (production adds Lighthouse); seeds/reset via `scripts/seed-runner.ts`; env/workflows/gotchas `docs/ENVIRONMENTS.md` §5–§6; logging `docs/CODE-REVIEW.md` § Security; deploy/preview/30s cap `README.md` § Deployment.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
