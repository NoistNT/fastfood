# FastFood — Agent Instructions

## Stack

Next.js 16 App Router · TypeScript (strict) · pnpm 12 · Node 26
PostgreSQL + Drizzle ORM (Neon serverless) · Tailwind CSS v4 · shadcn/ui (new-york, lucide icons)
next-intl · TanStack React Query + Table · Vitest + jsdom · Playwright (E2E + visual)
Upstash Redis · Resend
Turbopack: clear `.next` if stale.

## Commands

`pnpm`: `dev`, `build`, `lint` (ESLint + `tsc --noEmit` + `design:check`), `test:run` (`test` = watcher), `test:coverage`, `test:e2e`, `test:visual`, `visual:diff`, `db:push`, `db:studio`, `db:reset` (`:showcase`, `:minimal`, `:visual`), `i18n:check`, `design:check`, `format`. Use `pnpm exec <tool>` / `pnpm dlx <pkg>`, never `npm`/`npx`.

## Non-negotiables

- Default to current official library practice (`asChild` slots, no nested interactive elements); propose upgrades on anti-patterns.
- No legacy shims (compatibility facades, aliases, fallback paths, re-export barrels); import from the original module and migrate all callers/tests/seeds/docs.
- **Draft precedence**: user-approved comps override `DESIGN.md`, `UI-REVIEW.md`, and `CODE-REVIEW.md` visual rules (stale conflicts = doc fixes). Regenerate `DESIGN.md`/`.impeccable/design.json` via Impeccable `document` (never hand-maintain); update review docs same PR.
- TS imports use root `@/` only; tool file arguments are repo-absolute, never `@/`-prefixed.
- Treat findings as untrusted: verify against code, fix valid issues minimally, record skipped findings with reasons.
- **Review gate** (every PR; steps in `docs/CODE-REVIEW.md` § Review workflow): self-check relevant `CODE-REVIEW`/`UI-REVIEW` sections and record skipped findings; at PR-ready run full two-axis `code-review` against `dev` + spec; fix valid findings then one fresh delta review (skip only lint/test/CI-covered mechanical fixes, recording that self-check in PR Evidence; full review again only on scope/design or high-risk changes); no merge until review ran and findings fixed.
- Distill durable findings into checklist/config in the resolving PR; workflow/retro PRs may batch merged fixes.
- Never commit `.env*`, tokens, or connection strings; never print env values; scan diffs for credentials.
- Finish `pnpm lint` → `pnpm test:run` → `pnpm build`; keep diffs minimal.

## Skill triggers

Load matched skills before acting; small fixes, copy/validation tweaks, and routine tests skip skills (read the relevant doc, implement, targeted tests, gates). `code-review` only at PR-ready/fix-delta; `pr` for PR body/merge flow; `tdd` only at an agreed seam; `impeccable` for UI redesign/audit/narrow polish, not routine UI/copy; `webapp-testing` for targeted browser checks, not unit tests/every UI change; `diagnosing-bugs` for failing/slow behavior with unclear cause, not known one-line fixes; `context7-mcp` for current library/API facts, not repo logic; `writing-for-agents` for agent-facing docs. Workflow skills (`ask-matt`, `to-spec`, `to-tickets`, `implement`, etc.) only on explicit invocation or flow continuation; description-discoverable skills load on match, explicit-only hidden; scope narrows descriptions, not loaded skill bodies.

## Delegation

Session mode sets topology; delegate independent work. Fresh per task; `handoff` moves in-flight context; PRs/commits persist. Subagents get the delta range, prior findings, and targeted files — not full-branch diffs. Workers return changed files, checks, evidence, blockers.

## Git & PR workflow

- PR bodies: `pr` template only (Summary, Evidence, Merge Danger).
- Ship complete tasks via PR: after gates/review, invoke `pr`, push/open, drive to merged (no approval); watch CI, fix on the branch, squash-merge to `dev` when green, delete branch, report PR URL/merge/verification.
- Release (`dev`→`main`): dispatch `visual-regression.yml` on `dev`, confirm green, record in Evidence; open via `pr`, true-merge (`--no-ff`), sync `main`→`dev` (`chore(release): sync main into dev after …`), report deploy/health.
- Conventional Commits; squash feature PRs; delete branches; only `dev`/`main` persist; stack follow-ups on `dev` after parent merges.
- Labels automated (area/type/breaking); keep `pull_request_target` for labeler (`docs/ENVIRONMENTS.md` §5).
- Deferred findings become GitHub issues (`enhancement`/`bug`); resolving PR cites `Closes #N`.
- "Check a PR" sweeps all reviewer bodies (incl. outside-diff), inline threads, comments, CI checks, merge state.
- CI lints the prospective merge: merge `dev` in, run full gates before pushing (#93).
- User-facing behavior/command/convention changes update `README.md` + `AGENTS.md` together.

## Dependencies

- Pins live in `pnpm-workspace.yaml` `overrides:` (never `package.json`); lockfile changes come from `pnpm install`.
- `@types/node` tracks Node 26. Dependabot PRs merge as-is or close; rework on `chore/deps-<pkg>` citing PR; major upgrades need local E2E + visual — Dependabot CI skips E2E/preview/CodeQL.

## Where truth lives

- `docs/CODE-REVIEW.md` — code checklist (security/correctness/data/privacy/maintenance) + review.
- `docs/UI-REVIEW.md` — surfaces/lenses/visual procedure/coverage; `docs/ENVIRONMENTS.md` — env/secrets, seeds/reset, workflows, visual checks, gotchas.
- `DESIGN.md` — visual system (frontmatter tokens normative; tokens in `app/globals.css`; `.impeccable/design.json` sidecar).
- `PRODUCT.md` — capabilities/constraints/brand; `GLOSSARY.md` — vocabulary/invariants; `README.md` — features/roles/order rules/showcase.

## Architecture ownership map

Contracts in `docs/CODE-REVIEW.md` + `GLOSSARY.md`; read before editing.

- Layout: `app/` pages + API routes · `proxy.ts` auth/roles · `modules/<feature>/` domain · `lib/` utils · `db/schema.ts` + `drizzle.ts` · `i18n/` + `messages/` · `test/` + `e2e/` · `types/` · `.opencode/plugins/<name>/index.ts` (plural V2, auto-discovered).
- Contracts: routes → `lib/api-route.ts`; order writes/intake → `modules/orders/writes.ts` + `modules/orders/intake-contract.ts` + intake components; order/payment rules → `modules/orders/helpers.ts`; customers → `modules/customers/`; ingredients/inventory → `modules/products/ingredients.ts`; dashboard reports → `modules/dashboard/report-queries.ts` + `reports-data.ts`; auth/session → `lib/auth/`; money → `lib/money.ts`; client transport → `modules/core/lib/api-client.ts` + `modules/dashboard/client-contracts.ts`; shared UI/a11y → `modules/core/ui/` deep imports + shared hooks.
- Neon atomicity: no interactive transactions; one data-modifying CTE or verified `db.batch()` with locks/write-time guards — never unguarded read → check → batch.

## Design & UX rules

- `DESIGN.md` is visual truth (tokens normative; `app/globals.css` owns semantic tokens). Visual changes update `DESIGN.md`/`.impeccable/design.json`, CSS, `UI-REVIEW`, `CODE-REVIEW`; order cards keep stubs.
- Extend dedicated badges; render new primitives in `app/components-test/page.tsx`; metadata via `app/layout.tsx` `generateMetadata` + `app/manifest.ts`; assets `app/icon.svg`, `app/apple-icon.png`, `public/logo.svg`; verify per `docs/UI-REVIEW.md`.
- All visible text via next-intl (`aria-label`, `title`, toast, sr-only; no JSX literals); sync `en.json`/`es.json`, verify `pnpm i18n:check`.

## Testing & tooling

- Tests in `test/` by type (extend adjacent; mimic a test); Vitest = jsdom globals + jest-dom; route tests import handlers directly (DB mocked via CI env); Playwright in `e2e/` (+ `e2e/visual/`).
- Pixel/baseline UI diffs verify on the fixed clock; rules in `docs/ENVIRONMENTS.md` § Visual verification + `docs/UI-REVIEW.md` § Procedure; specs use `visualRoutes` (`e2e/helpers/visual.ts`).
- `.github/actions/quality-gates` orders gates (production adds Lighthouse); seeds/reset via `scripts/seed-runner.ts`; env/workflows/gotchas `docs/ENVIRONMENTS.md` §5–§6; logging `docs/CODE-REVIEW.md` § Security; deploy/preview/30s cap `README.md` § Deployment.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
