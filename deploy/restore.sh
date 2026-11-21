#!/usr/bin/env bash
# Restores the production system from a backup. Run it from the deploy/ folder on the server:
#
#   bash restore.sh backups/hale-20261120-020000.sql.gz                                      the database
#   bash restore.sh backups/hale-20261120-020000.sql.gz backups/hale-uploads-20261120-020000.tar.gz   and the product photos
#
# It stops the website and the API, replaces the database (and the photos if you give the archive) with the backup, and starts
# them again. EVERYTHING ENTERED SINCE THAT BACKUP IS LOST, so it asks you to type RESTORE first (--yes skips the question, for
# the automatic test of this script).

set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

yes=false
args=()
for argument in "$@"; do
  if [ "$argument" = "--yes" ]; then yes=true; else args+=("$argument"); fi
done

dump="${args[0]:-}"
uploads="${args[1]:-}"
if [ -z "$dump" ] || [ ! -f "$dump" ]; then
  echo "Usage: bash restore.sh backups/hale-....sql.gz [backups/hale-uploads-....tar.gz] [--yes]" >&2
  exit 2
fi
if [ -n "$uploads" ] && [ ! -f "$uploads" ]; then
  echo "There is no file $uploads" >&2
  exit 2
fi

if [ "$yes" != true ]; then
  echo "This replaces the live database with $dump."
  echo "Everything entered since that backup will be lost. Type RESTORE to go on:"
  read -r answer
  [ "$answer" = "RESTORE" ] || { echo "Nothing was changed."; exit 1; }
fi

# The files are given to the one-off containers by their full path, because a path relative to this folder means nothing to them.
absolute() { echo "$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"; }

echo "Stopping the website, the API and the backups"
docker compose stop frontend backend backup

echo "Restoring the database"
docker compose run --rm --no-deps -T \
  -v "$(absolute "$dump"):/restore/dump.sql.gz:ro" \
  --entrypoint bash backup /backup/restore-database.sh /restore/dump.sql.gz

if [ -n "$uploads" ]; then
  echo "Restoring the product photos"
  docker compose run --rm --no-deps -T \
    -v "$(absolute "$uploads"):/restore/uploads.tar.gz:ro" \
    --entrypoint sh backend -c 'find /data/uploads -mindepth 1 -delete && tar -xzf /restore/uploads.tar.gz -C /data/uploads'
fi

echo "Starting everything again"
docker compose start backend frontend backup
echo "Done. The API checks the database when it starts; give it a minute, then look at the site."
