#!/usr/bin/env bash
# Starts or stops the throwaway copy of the whole system that the browser journeys (Playwright) run against:
# a PostgreSQL 17 container, the API (the built jar) and the website (a production build). It never touches your
# development database, your .env or your own servers: it uses its own ports and its own container.
#
#   bash scripts/e2e-stack.sh start    build and start everything, then wait until it answers
#   bash scripts/e2e-stack.sh stop     stop everything and remove the container (safe to run twice)
#
# Ports (change with E2E_DB_PORT, E2E_API_PORT, E2E_SITE_PORT): PostgreSQL 5435, API 8200, website 3200.
# Logs and process ids are kept in .e2e/ (git-ignored) so a failed run can be read afterwards.
#
# The owner this stack knows is owner@e2e.test with the password below. They are test values for this throwaway
# stack only; nothing here is a real login.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STATE="$ROOT/.e2e"
DB_PORT="${E2E_DB_PORT:-5435}"
API_PORT="${E2E_API_PORT:-8200}"
SITE_PORT="${E2E_SITE_PORT:-3200}"
CONTAINER="hale-e2e-db"

stop_pid_file() {
  local file="$1"
  if [ -f "$file" ]; then
    local pid
    pid="$(cat "$file")"
    # Stop the process and the children it started (npm and java start others).
    pkill -TERM -P "$pid" 2>/dev/null || true
    kill "$pid" 2>/dev/null || true
    rm -f "$file"
  fi
}

stop() {
  stop_pid_file "$STATE/site.pid"
  stop_pid_file "$STATE/api.pid"
  docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
}

wait_for() {
  local name="$1" url="$2" seconds="$3"
  for _ in $(seq 1 "$seconds"); do
    if curl -fs -o /dev/null "$url"; then
      echo "$name is ready"
      return 0
    fi
    sleep 1
  done
  echo "$name did not answer at $url within $seconds seconds. See $STATE/." >&2
  return 1
}

start() {
  for port in "$DB_PORT" "$API_PORT" "$SITE_PORT"; do
    if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
      echo "Port $port is already in use. Stop whatever uses it, or set E2E_DB_PORT, E2E_API_PORT or E2E_SITE_PORT." >&2
      exit 1
    fi
  done
  mkdir -p "$STATE"
  rm -f "$STATE"/*.log

  echo "Starting PostgreSQL on port $DB_PORT"
  docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
  docker run -d --name "$CONTAINER" -e POSTGRES_DB=hale -e POSTGRES_USER=hale -e POSTGRES_PASSWORD=e2e_password \
    -p "$DB_PORT:5432" postgres:17 >/dev/null
  for _ in $(seq 1 60); do
    docker exec "$CONTAINER" pg_isready -U hale -d hale >/dev/null 2>&1 && break
    sleep 1
  done

  echo "Building the API"
  (cd "$ROOT/backend" && ./mvnw -B -q -DskipTests package)
  JAR="$(ls "$ROOT"/backend/target/backend-*.jar | grep -v '\.original$' | head -1)"

  echo "Starting the API on port $API_PORT"
  # The API runs from an empty folder so it cannot read your repo-root .env (it looks for ../.env). Real environment
  # variables are all it gets. The rate limits are raised because the journeys place many orders and log in often.
  mkdir -p "$STATE/run"
  (
    cd "$STATE/run"
    DB_PORT="$DB_PORT" DB_PASSWORD="e2e_password" SERVER_PORT="$API_PORT" \
      SITE_ORIGIN="http://localhost:$SITE_PORT" \
      JWT_SECRET="e2e-only-signing-key-e2e-only-signing-key-e2e-only" \
      OWNER_EMAIL="owner@e2e.test" OWNER_PASSWORD="e2e-owner-pass-123" \
      DELIVERY_FLAT_FEE="450" IMAGES_PUBLIC_BASE_URL="http://localhost:$API_PORT/media" \
      BANK_NAME="E2E Test Bank" BANK_ACCOUNT_NAME="HALE E2E Account" BANK_ACCOUNT_NUMBER="000 111 2222" \
      BUSINESS_ADDRESS="No. 12, Galle Road | Colombo 03" BUSINESS_EMAIL="hello@e2e.test" \
      BUSINESS_HOURS="Monday - Friday = 9.00 - 18.00 | Sunday = Closed" \
      RATE_LIMIT_ORDER_PER_HOUR=1000 RATE_LIMIT_LOGIN_PER_MINUTE=1000 RATE_LIMIT_REGISTER_PER_HOUR=1000 \
      RATE_LIMIT_BOOKING_PER_HOUR=1000 RATE_LIMIT_LOOKUP_PER_MINUTE=1000 RATE_LIMIT_QUOTE_PER_MINUTE=1000 \
      nohup java -jar "$JAR" >"$STATE/api.log" 2>&1 &
    echo $! >"$STATE/api.pid"
  )
  wait_for "The API" "http://localhost:$API_PORT/actuator/health" 120

  echo "Building the website"
  # NEXT_PUBLIC_API_BASE_URL is baked into the pages at build time (the browser calls the API directly).
  (cd "$ROOT/frontend" && NEXT_PUBLIC_API_BASE_URL="http://localhost:$API_PORT" API_BASE_URL="http://localhost:$API_PORT" npm run build >"$STATE/build.log" 2>&1) \
    || { echo "The website build failed. See $STATE/build.log" >&2; exit 1; }

  echo "Starting the website on port $SITE_PORT"
  (
    cd "$ROOT/frontend"
    NEXT_PUBLIC_API_BASE_URL="http://localhost:$API_PORT" API_BASE_URL="http://localhost:$API_PORT" \
      nohup npx next start -p "$SITE_PORT" >"$STATE/site.log" 2>&1 &
    echo $! >"$STATE/site.pid"
  )
  wait_for "The website" "http://localhost:$SITE_PORT/" 60
}

case "${1:-}" in
  start) start ;;
  stop) stop ;;
  *) echo "Usage: bash scripts/e2e-stack.sh start|stop" >&2; exit 2 ;;
esac
