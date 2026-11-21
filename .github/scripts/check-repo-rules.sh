#!/usr/bin/env bash
# Checks the repository rules from CLAUDE.md that a machine can verify.
#
# Run it locally from the repo root:
#   bash .github/scripts/check-repo-rules.sh                        # rules 1 and 2
#   BASE_REF=development bash .github/scripts/check-repo-rules.sh   # also rule 3
#
# In CI it runs on every pull request and push. BASE_REF is the branch the PR
# targets; it is empty on pushes, so rule 3 is skipped there.

set -euo pipefail

MIGRATION_DIR="backend/src/main/resources/db/migration"
failures=0

fail() {
  # "::error::" is a GitHub Actions workflow command: the message shows up as a
  # red annotation on the run. Locally it just prints as plain text.
  echo "::error::$1"
  failures=$((failures + 1))
}

# ---------------------------------------------------------------------------
echo "Rule 1: no secrets or build output tracked in Git"
forbidden=$(git ls-files | grep -E '(^|/)(\.env|local\.properties)$|(^|/)(node_modules|target|\.next)/' || true)
if [ -n "$forbidden" ]; then
  fail "These must not be tracked by Git (see CLAUDE.md): $(echo "$forbidden" | head -20 | tr '\n' ' ')"
fi

# ---------------------------------------------------------------------------
echo "Rule 2: Flyway migration names are valid and version numbers are unique"
versions=""
for path in "$MIGRATION_DIR"/*; do
  [ -f "$path" ] || continue
  name=$(basename "$path")
  if ! echo "$name" | grep -qE '^V[0-9]+__[A-Za-z0-9_]+\.sql$'; then
    fail "Migration '$name' must be named V<number>__<description>.sql (two underscores)."
    continue
  fi
  number=${name#V}
  number=${number%%__*}
  # 10# forces base 10, so V01 and V1 count as the same version (Flyway does too).
  versions="$versions $((10#$number))"
done

# shellcheck disable=SC2086  # word splitting is intended here
duplicates=$(echo $versions | tr ' ' '\n' | sort -n | uniq -d | tr '\n' ' ')
if [ -n "$duplicates" ]; then
  fail "More than one migration uses version number(s): $duplicates. Rename yours to the next free number."
fi

# ---------------------------------------------------------------------------
echo "Rule 3: migrations that are already merged are never edited"
if [ -z "${BASE_REF:-}" ]; then
  echo "  skipped (BASE_REF is not set; this rule only applies to pull requests)"
elif ! git rev-parse --verify --quiet "origin/$BASE_REF" > /dev/null; then
  fail "Cannot find origin/$BASE_REF to compare against. Run 'git fetch origin $BASE_REF' first."
else
  # Compare against the target branch. Added files (A) are fine; modified (M),
  # deleted (D), renamed (R) or type-changed (T) files mean a merged migration was touched.
  changed=$(git diff --name-status --diff-filter=MDRT "origin/$BASE_REF...HEAD" -- "$MIGRATION_DIR")
  if [ -n "$changed" ]; then
    fail "Merged migrations must not be edited, renamed or deleted. Add a new migration instead. Changed: $(echo "$changed" | tr '\t\n' '  ')"
  fi
fi

# ---------------------------------------------------------------------------
if [ "$failures" -gt 0 ]; then
  echo "$failures rule(s) failed."
  exit 1
fi
echo "All repo rules passed."
