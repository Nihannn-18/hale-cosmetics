#!/usr/bin/env bash
# Runs backup.sh every night at BACKUP_HOUR (default 02, in the time zone of the container, which is Asia/Colombo). If a backup
# fails the loop writes it to the log (docker compose logs backup) and tries again the next night.

set -u

hour="${BACKUP_HOUR:-02}"
echo "Backups run every night at $hour:00 ($TZ) and are kept for ${KEEP_DAYS:-7} days."

while true; do
  now="$(date +%s)"
  next="$(date -d "today $hour:00" +%s)"
  if [ "$next" -le "$now" ]; then
    next="$(date -d "tomorrow $hour:00" +%s)"
  fi
  sleep "$((next - now))"
  bash /backup/backup.sh || echo "BACKUP FAILED at $(date)" >&2
done
