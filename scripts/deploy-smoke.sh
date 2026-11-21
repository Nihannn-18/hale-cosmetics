#!/usr/bin/env bash
# Tries the PRODUCTION setup (deploy/docker-compose.yml) on this computer, end to end, and removes it again:
#   - builds both Dockerfiles and starts the database, the API, the website, Caddy and the backup service together
#   - checks the site and the API through Caddy over HTTPS (a certificate Caddy makes for "localhost", so curl is told -k)
#   - checks what must NOT be reachable from outside: the API's health and description, the database, the API's own port
#   - signs the owner in through the proxy (the cookie must be Secure and httpOnly)
#   - takes a backup, changes something, restores the backup with deploy/restore.sh, and checks the change is gone
#
#   bash scripts/deploy-smoke.sh        (or `make deploy-check`; needs Docker; takes several minutes the first time)
#
# It uses its own project name, ports (HTTP 8088, HTTPS 8443) and test settings, and never reads deploy/.env. What it cannot try
# is the real certificate from Let's Encrypt, which needs a real domain pointing at a real server.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT/deploy"
# The working folder is inside the repository (git-ignored): Docker Desktop on a Mac shares /Users but not the system's own temporary
# folder, where a folder that Docker makes by itself for a bind mount never shows up on the host.
mkdir -p "$ROOT/.e2e"
TMP="$(mktemp -d "$ROOT/.e2e/deploy-smoke.XXXXXX")"
mkdir -p "$TMP/backups"
: > "$TMP/empty.env"

export COMPOSE_PROJECT_NAME=hale-smoke
export DOMAIN=localhost HTTP_PORT=8088 HTTPS_PORT=8443 SITE_ORIGIN=https://localhost:8443
export DB_PASSWORD=smoke_db_password_only JWT_SECRET=smoke-only-signing-key-smoke-only-signing-key
export OWNER_EMAIL=owner@smoke.test OWNER_PASSWORD=smoke-owner-pass-123
export BUSINESS_ADDRESS="No. 12, Galle Road | Colombo 03" BUSINESS_EMAIL=hello@smoke.test BUSINESS_HOURS="Monday - Friday = 9.00 - 18.00"
export BACKUP_DIR="$TMP/backups"
SITE="https://localhost:8443"

# A fixed empty env file, so the real deploy/.env (if there is one) is never read by this test.
compose() { docker compose --env-file "$TMP/empty.env" "$@"; }

cleanup() {
  compose down -v --remove-orphans >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap cleanup EXIT

failures=0
check() {
  local description="$1"
  shift
  if "$@" >/dev/null 2>&1; then
    echo "  ok    $description"
  else
    echo "  FAIL  $description"
    failures=$((failures + 1))
  fi
}

# --- build and start ---
echo "Building and starting the production setup (the first time takes several minutes)"
compose up -d --build --wait --wait-timeout 420

# --- through the proxy ---
echo "Through Caddy"
check "the home page answers 200 over HTTPS with the landing heading" bash -c "curl -ks $SITE/ | grep -q 'Elevating your'"
check "the API answers through /api with the business details" bash -c "curl -ks $SITE/api/v1/business | grep -q 'Galle Road'"
check "the shop lists products (the seed catalogue is there)" bash -c "curl -ks '$SITE/api/v1/products' | grep -q 'Alpha Arbutin Serum'"
check "HTTPS answers with Strict-Transport-Security" bash -c "curl -ksI $SITE/ | grep -qi '^strict-transport-security'"
check "the server does not announce its software (no Server header)" bash -c "! curl -ksI $SITE/ | grep -qi '^server:'"
check "plain http is sent to https" bash -c "[ \"\$(curl -s -o /dev/null -w '%{http_code}' http://localhost:8088/)\" = 308 ]"

# --- what must not be reachable ---
echo "Not reachable from outside"
check "the API's health endpoint is not served through the proxy" bash -c "! curl -ks $SITE/actuator/health | grep -q '\"status\"'"
check "the API's description is not published through the proxy" bash -c "! curl -ks $SITE/v3/api-docs | grep -q 'openapi'"
# Asked of the API itself, inside its container. (The answer is worked out here, before check runs it: `compose` is a function of this script.)
api_description_status="$(compose exec -T backend curl -s -o /dev/null -w '%{http_code}' http://localhost:8080/v3/api-docs || true)"
check "the API itself does not publish its description (OPENAPI_ENABLED is off; it answered $api_description_status)" test "$api_description_status" = 404
# Which services have a port open on this computer. Only Caddy may.
published() {
  compose ps --format json | python3 -c '
import json, sys
text = sys.stdin.read().strip()
try:
    containers = json.loads(text)
    containers = containers if isinstance(containers, list) else [containers]
except ValueError:
    containers = [json.loads(line) for line in text.splitlines() if line.strip()]
for container in containers:
    if any(port.get("PublishedPort", 0) > 0 for port in container.get("Publishers") or []):
        print(container["Service"])'
}
check "only Caddy has a port open (the API, the website, the database and the backup service have none)" bash -c "[ \"$(published | sort | tr '\n' ' ')\" = 'caddy ' ]"

# --- the owner signs in through the proxy ---
echo "Signing in"
JAR="$TMP/cookies.txt"
curl -ks -c "$JAR" -o /dev/null "$SITE/api/v1/categories"
xsrf() { awk '$6 == "XSRF-TOKEN" { print $7 }' "$JAR"; }
login_headers="$(curl -ks -b "$JAR" -c "$JAR" -D - -o /dev/null -X POST "$SITE/api/v1/auth/login" \
  -H 'Content-Type: application/json' -H "X-XSRF-TOKEN: $(xsrf)" \
  -d "{\"email\":\"$OWNER_EMAIL\",\"password\":\"$OWNER_PASSWORD\"}")"
check "the owner can sign in" bash -c "echo '$login_headers' | head -1 | grep -q ' 200'"
check "the login cookie is Secure, httpOnly and SameSite=Strict" bash -c "echo '$login_headers' | grep -i '^set-cookie: hale_session' | grep -qi 'secure' && echo '$login_headers' | grep -i '^set-cookie: hale_session' | grep -qi 'httponly' && echo '$login_headers' | grep -i '^set-cookie: hale_session' | grep -qi 'samesite=strict'"

# --- backup, change, restore ---
echo "Backup and restore"
compose exec -T backup bash /backup/backup.sh
dump="$(ls "$BACKUP_DIR"/hale-2*.sql.gz | head -1)"
check "the backup file is on the host and is a good gzip" gzip -t "$dump"

curl -ks -b "$JAR" -c "$JAR" -o /dev/null -X POST "$SITE/api/v1/admin/categories" \
  -H 'Content-Type: application/json' -H "X-XSRF-TOKEN: $(xsrf)" -d '{"name":"Smoke Test Category"}'
check "a change made after the backup is in the live system" bash -c "curl -ks $SITE/api/v1/categories | grep -q 'Smoke Test Category'"

bash restore.sh --yes "$dump"

echo "Waiting for the API after the restore"
for _ in $(seq 1 90); do
  curl -ks -o /dev/null -f "$SITE/api/v1/categories" && break
  sleep 2
done
check "after the restore the change made later is gone" bash -c "! curl -ks $SITE/api/v1/categories | grep -q 'Smoke Test Category'"
check "after the restore the seed catalogue is still there" bash -c "curl -ks '$SITE/api/v1/products' | grep -q 'Alpha Arbutin Serum'"
rm -f "$JAR"
curl -ks -c "$JAR" -o /dev/null "$SITE/api/v1/categories"
check "after the restore the owner can still sign in (the account came back with the database)" bash -c "curl -ks -b $JAR -o /dev/null -w '%{http_code}' -X POST $SITE/api/v1/auth/login -H 'Content-Type: application/json' -H 'X-XSRF-TOKEN: $(xsrf)' -d '{\"email\":\"$OWNER_EMAIL\",\"password\":\"$OWNER_PASSWORD\"}' | grep -q 200"

echo
if [ "$failures" -eq 0 ]; then
  echo "The production setup works: everything above is ok."
else
  echo "$failures check(s) failed. The logs: cd deploy && docker compose logs (the test removes its containers when it ends; run it again with the lines at the top of this script to look closer)." >&2
  exit 1
fi
