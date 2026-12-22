#!/usr/bin/env bash
# Daily backup of the live D1 database (scw-db) to Google Drive.
#
#   1. Exports the whole database as SQL (wrangler d1 export --remote)
#   2. Compresses it:  scw-db-YYYY-MM-DD_HHMM.sql.gz  (Indian time)
#   3. Uploads it to Google Drive with rclone:  <DRIVE_DIR>/YYYY/MM/<file>
#   4. Optionally deletes Drive backups older than RETENTION_DAYS (0 = keep everything)
#
# Optional manual backup from a computer. The nightly backup runs on the server (src/backup.js).
# Needs: Node + `npm ci` in backend/, rclone with a remote for Google Drive (see docs/BACKUP.md),
#        and Cloudflare access (wrangler login, or CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID).
# No passwords or tokens live in this file.
set -euo pipefail

RCLONE_REMOTE="${RCLONE_REMOTE:-gdrive}"                  # name given in `rclone config`
DRIVE_DIR="${DRIVE_DIR:-SCW-Backups}"                      # folder in Google Drive
RETENTION_DAYS="${RETENTION_DAYS:-0}"                      # 0 = keep all backups
DB_NAME="${DB_NAME:-scw-db}"

cd "$(dirname "$0")/.."                                    # backend/
STAMP="$(TZ=Asia/Kolkata date +%F_%H%M)"
YEAR="$(TZ=Asia/Kolkata date +%Y)"; MONTH="$(TZ=Asia/Kolkata date +%m)"
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
FILE="$WORK/${DB_NAME}-${STAMP}.sql"

echo "→ Exporting ${DB_NAME} …"
npx --no-install wrangler d1 export "$DB_NAME" --remote --output "$FILE" >/dev/null

# Sanity check: refuse to upload an empty or broken export.
SIZE=$(wc -c < "$FILE")
if [ "$SIZE" -lt 1000 ] || ! grep -q "CREATE TABLE" "$FILE"; then
  echo "✘ Export looks wrong (${SIZE} bytes). Nothing uploaded." >&2; exit 1
fi
TABLES=$(grep -c "^CREATE TABLE" "$FILE" || true)
ROWS=$(grep -c "^INSERT INTO" "$FILE" || true)

gzip -9 "$FILE"
DEST="${RCLONE_REMOTE}:${DRIVE_DIR}/${YEAR}/${MONTH}/"
echo "→ Uploading $(basename "$FILE").gz (${TABLES} tables, ${ROWS} rows) to ${DEST}"
rclone copy "$FILE.gz" "$DEST" --retries 3 --low-level-retries 10
rclone check "$WORK" "$DEST" --one-way --include "$(basename "$FILE").gz" >/dev/null 2>&1 \
  && echo "✔ Uploaded and verified" || { echo "✘ Upload could not be verified" >&2; exit 1; }

if [ "$RETENTION_DAYS" -gt 0 ]; then
  echo "→ Removing backups older than ${RETENTION_DAYS} days"
  rclone delete "${RCLONE_REMOTE}:${DRIVE_DIR}" --min-age "${RETENTION_DAYS}d" --include "${DB_NAME}-*.sql.gz"
  rclone rmdirs "${RCLONE_REMOTE}:${DRIVE_DIR}" --leave-root
fi
echo "✔ Backup done: ${DRIVE_DIR}/${YEAR}/${MONTH}/$(basename "$FILE").gz"
