#!/usr/bin/env bash
# One backup: the database as a compressed SQL file, the product photos as a compressed archive, then the old backups removed.
# It runs every night from backup-loop.sh, and by hand: `docker compose exec backup bash /backup/backup.sh`.
#
# Where things come from (all have the right value inside the backup container; the tests set their own):
#   PGHOST, PGUSER, PGDATABASE, PGPASSWORD   how to reach the database (the standard PostgreSQL settings)
#   BACKUP_DIR (/backups)   where the files go        UPLOADS_DIR (/data/uploads)   the product photos
#   KEEP_DAYS (7)           backups older than this many days are removed

set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/backups}"
UPLOADS_DIR="${UPLOADS_DIR:-/data/uploads}"
KEEP_DAYS="${KEEP_DAYS:-7}"
stamp="$(date +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"

# Written under a temporary name and renamed only when complete and readable, so a backup that was interrupted or is broken
# never looks like a good one.
partial="$BACKUP_DIR/.hale-$stamp.sql.gz.partial"
pg_dump --no-owner --no-privileges | gzip > "$partial"
gzip -t "$partial"
mv "$partial" "$BACKUP_DIR/hale-$stamp.sql.gz"
echo "Backed up the database to $BACKUP_DIR/hale-$stamp.sql.gz"

# The photos are files on disk, not in the database, so they are saved too (nothing to save is not an error).
if [ -d "$UPLOADS_DIR" ] && [ -n "$(ls -A "$UPLOADS_DIR" 2>/dev/null)" ]; then
  tar -czf "$BACKUP_DIR/hale-uploads-$stamp.tar.gz" -C "$UPLOADS_DIR" .
  echo "Backed up the photos to $BACKUP_DIR/hale-uploads-$stamp.tar.gz"
fi

# Only after a good new backup are the old ones removed, so a failing backup never costs the ones that still work. With 7 days
# kept, the backups of today and the six days before stay and the one of a week ago goes.
find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'hale-*.sql.gz' -o -name 'hale-uploads-*.tar.gz' \) -mtime +"$((KEEP_DAYS - 1))" -print -delete \
  | sed 's/^/Removed the old backup /'
