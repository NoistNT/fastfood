#!/usr/bin/env bash
# Regenerate fixed-clock visual baselines end to end (see docs/ENVIRONMENTS.md
# § Visual verification). Guards the two silent-failure modes of the manual
# sequence: Playwright reusing a foreign server on :3000 (reuseExistingServer,
# no fixed clock) and regenerating from a stale .next build.
set -euo pipefail

if curl -s -o /dev/null http://localhost:3000/; then
  echo "error: something is already listening on :3000 — stop it first." >&2
  echo "Playwright would silently reuse it (no fixed clock, wrong captures)." >&2
  exit 1
fi

restore_showcase() {
  echo "Restoring showcase data (pnpm db:reset)..."
  pnpm db:reset >/dev/null 2>&1 || true
}

rm -rf .next/cache
echo "Building demo bundle (NEXT_PUBLIC_DEMO_MODE=true)..."
NEXT_PUBLIC_DEMO_MODE=true pnpm build >/dev/null

# From here on the development DB gets overwritten — always restore showcase.
trap restore_showcase EXIT

echo "Resetting development DB to the fixed-clock visual seed..."
pnpm db:reset:visual

echo "Regenerating baselines..."
E2E_DB_URL=true pnpm test:visual

trap - EXIT
restore_showcase

echo "Done. Review changed snapshots before committing:"
echo "  - open one unrelated snapshot (overview/reports) and confirm the fixed"
echo "    Jan 15 date — real-date captures mean the wrong server/env was used."
echo "  - revert unrelated churn (e.g. login pages) per docs/UI-REVIEW.md."
git status --short e2e/visual || true
