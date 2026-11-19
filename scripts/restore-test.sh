#!/usr/bin/env bash
# Proves that a backup really can be restored. It takes a real backup of a running PostgreSQL container (with the same
# deploy/backup/backup.sh that runs every night), restores it into a brand new, empty PostgreSQL container (with the same
# deploy/backup/restore-database.sh that deploy/restore.sh uses), and then compares the two: every table, row by row (a checksum
# of its contents), and every sequence (so order and invoice numbers carry on from where they were). Any difference, or a source
# with nothing in it, fails the test. It also checks the backup script's seven-day rule: a backup a week old is removed, one a
# day younger stays, and a file that is not a backup is never touched.
#
#   bash scripts/restore-test.sh hale-e2e-db       the container to back up (the database of the browser journeys)
#
# Used at the end of `make e2e`, so the journeys' own orders, appointments and invoices are what gets backed up and restored. It
# needs only Docker. The new container is removed afterwards, whatever happens.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SOURCE="${1:?Say which PostgreSQL container to back up, for example: bash scripts/restore-test.sh hale-e2e-db}"
TARGET="hale-restore-test-db"
DB_USER="hale"
DB_NAME="hale"
WORK="$(mktemp -d)"

cleanup() {
  docker rm -f "$TARGET" >/dev/null 2>&1 || true
  docker exec "$SOURCE" rm -rf /tmp/restore-test >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT

echo "Backing up $SOURCE with the real backup script"
docker exec "$SOURCE" mkdir -p /tmp/restore-test/out
# Backups of different ages (7 days and 1 hour, 6 days and 23 hours, 10 days, 3 days; in hours, because GNU touch reads "7 days 1 hour
# ago" as seven days from now), and a file that is not a backup, are put where the backups go, to see which the script removes.
docker exec "$SOURCE" bash -c '
  cd /tmp/restore-test/out
  touch -d "169 hours ago" hale-20200101-000000.sql.gz
  touch -d "167 hours ago" hale-20200102-000000.sql.gz
  touch -d "240 hours ago" hale-uploads-20200101-000000.tar.gz
  touch -d "72 hours ago" hale-uploads-20200102-000000.tar.gz
  touch -d "720 hours ago" notes-from-the-owner.txt'
docker cp "$ROOT/deploy/backup/backup.sh" "$SOURCE:/tmp/restore-test/backup.sh"
docker exec -e PGUSER="$DB_USER" -e PGDATABASE="$DB_NAME" -e BACKUP_DIR=/tmp/restore-test/out -e UPLOADS_DIR=/nowhere \
  "$SOURCE" bash /tmp/restore-test/backup.sh
docker cp "$SOURCE:/tmp/restore-test/out" "$WORK/out"
dump="$(ls -t "$WORK"/out/hale-2*.sql.gz | head -1)"

# The seven-day rule. (The new backup is the newest .sql.gz; the old test files are all named 2020.)
expect_gone() { [ ! -e "$WORK/out/$1" ] || { echo "$1 should have been removed (older than seven days) but is still there." >&2; exit 1; }; }
expect_kept() { [ -e "$WORK/out/$1" ] || { echo "$1 should have been kept but was removed." >&2; exit 1; }; }
expect_gone hale-20200101-000000.sql.gz
expect_gone hale-uploads-20200101-000000.tar.gz
expect_kept hale-20200102-000000.sql.gz
expect_kept hale-uploads-20200102-000000.tar.gz
expect_kept notes-from-the-owner.txt
case "$(basename "$dump")" in hale-2020*) echo "The new backup is missing: the newest is one of the old test files." >&2; exit 1 ;; esac
echo "The backup script kept what is under seven days old, removed the rest, and left the owner's own file alone."

echo "Starting a new, empty PostgreSQL"
docker rm -f "$TARGET" >/dev/null 2>&1 || true
docker run -d --name "$TARGET" -e POSTGRES_USER="$DB_USER" -e POSTGRES_PASSWORD=restore_test_pw -e POSTGRES_DB="$DB_NAME" postgres:17 >/dev/null
# The image starts a temporary server to set itself up and then a real one; only the real one answers on TCP.
for _ in $(seq 1 60); do
  docker exec "$TARGET" pg_isready -h localhost -U "$DB_USER" >/dev/null 2>&1 && break
  sleep 1
done
docker exec "$TARGET" pg_isready -h localhost -U "$DB_USER" >/dev/null

echo "Restoring the backup into it with the real restore script"
docker run --rm --network "container:$TARGET" \
  -v "$ROOT/deploy/backup:/backup:ro" -v "$WORK/out:/restore:ro" \
  -e PGHOST=localhost -e PGUSER="$DB_USER" -e PGPASSWORD=restore_test_pw -e PGDATABASE="$DB_NAME" \
  postgres:17 bash /backup/restore-database.sh "/restore/$(basename "$dump")"

# A fingerprint of a database: for each table its name, its number of rows and a checksum of all its rows, then each sequence and
# where it has got to.
fingerprint() {
  local container="$1" tables table
  tables="$(docker exec "$container" psql -U "$DB_USER" -d "$DB_NAME" -At -c "select tablename from pg_tables where schemaname = 'public' order by 1")"
  for table in $tables; do
    docker exec "$container" psql -U "$DB_USER" -d "$DB_NAME" -At \
      -c "select '$table', count(*), coalesce(md5(string_agg(x::text, '|' order by x::text)), 'empty') from public.\"$table\" x"
  done
  docker exec "$container" psql -U "$DB_USER" -d "$DB_NAME" -At \
    -c "select 'sequence ' || sequencename, coalesce(last_value::text, 'unused') from pg_sequences where schemaname = 'public' order by 1"
}

fingerprint "$SOURCE" > "$WORK/source.txt"
fingerprint "$TARGET" > "$WORK/restored.txt"

tables="$(grep -vc '^sequence ' "$WORK/source.txt" || true)"
rows="$(grep -v '^sequence ' "$WORK/source.txt" | awk -F'|' '{ total += $2 } END { print total + 0 }')"
if [ "$tables" -lt 10 ] || [ "$rows" -lt 20 ]; then
  echo "The database that was backed up has only $tables tables and $rows rows, so this proves nothing." >&2
  exit 1
fi

if diff "$WORK/source.txt" "$WORK/restored.txt"; then
  echo "The restored database is identical: $tables tables, $rows rows, and every sequence where it was."
else
  echo "The restored database is NOT the same as the one that was backed up (see the difference above)." >&2
  exit 1
fi
