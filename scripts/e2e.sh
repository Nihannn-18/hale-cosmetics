#!/usr/bin/env bash
# Runs the four browser journeys (Playwright) against a throwaway copy of the whole system, proves a backup of what they made
# restores exactly (scripts/restore-test.sh), then removes the copy.
#
#   bash scripts/e2e.sh                       all four journeys
#   bash scripts/e2e.sh e2e/order.journey.ts  one journey (anything after the script name goes to Playwright)
#
# It starts PostgreSQL in Docker, the API and the website on their own ports (see scripts/e2e-stack.sh), so it needs Docker
# running and Java 21 and Node. It never touches your development database or your own servers, but it does build the
# website into frontend/.next, so stop `make frontend` first. Used by `make e2e` and by the "Browser journeys" check in CI.
#
# On a Mac with Google Chrome installed the journeys use that Chrome, so nothing has to be downloaded. Anywhere else (CI, or a
# Mac without Chrome) run `npx playwright install chromium` in frontend/ once.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# Whatever happens (a failed journey, Ctrl+C), the throwaway system is stopped and its container removed.
trap 'bash "$ROOT/scripts/e2e-stack.sh" stop' EXIT

bash "$ROOT/scripts/e2e-stack.sh" start

if [ -z "${E2E_BROWSER_CHANNEL:-}" ] && [ -z "${CI:-}" ] && [ -d "/Applications/Google Chrome.app" ]; then
  export E2E_BROWSER_CHANNEL=chrome
fi

cd "$ROOT/frontend"
npx playwright test "$@"

# The journeys have made real orders, appointments and invoices in the database. Prove that a backup of it restores exactly
# (scripts/restore-test.sh). E2E_SKIP_RESTORE_TEST=1 leaves this out.
if [ -z "${E2E_SKIP_RESTORE_TEST:-}" ]; then
  cd "$ROOT"
  bash scripts/restore-test.sh hale-e2e-db
fi
