#!/usr/bin/env bash
# Puts a database backup back: drops the database, makes it again and loads the file, all in one transaction, so a damaged file
# leaves the database empty rather than half-filled (run it again with a good file). The API must not be running meanwhile
# (deploy/restore.sh stops it first). It needs the standard PostgreSQL settings (PGHOST, PGUSER, PGPASSWORD) and the database name
# in PGDATABASE (default hale).
#
#   bash restore-database.sh /path/to/hale-20261120-020000.sql.gz

set -euo pipefail

dump="${1:?Say which backup to restore: bash restore-database.sh /path/to/hale-....sql.gz}"
database="${PGDATABASE:-hale}"

gzip -t "$dump"

# Connected to the maintenance database "postgres", because the one being replaced cannot be dropped from inside itself.
psql -d postgres -v ON_ERROR_STOP=1 -q \
  -c "DROP DATABASE IF EXISTS \"$database\" WITH (FORCE)" \
  -c "CREATE DATABASE \"$database\" OWNER \"$PGUSER\""

# -o /dev/null drops the one line of output per sequence that loading a dump prints; errors still show.
gunzip -c "$dump" | psql -d "$database" -v ON_ERROR_STOP=1 --single-transaction -q -o /dev/null
echo "Restored $dump into the database $database"
