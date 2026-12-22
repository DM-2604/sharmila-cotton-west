# Daily database backup to Google Drive

Panel → **Settings → Google Drive backup** (admin only).

- Every day at **23:50 IST** the server (Cloudflare Worker cron `20 18 * * *`) saves the whole database
  (bills, customers, products, settings, users) to the connected Google Drive, folder **SCW Backups**:
  `SCW-backup_22-12-2026_23-50_IST.sql.gz` (date and time in the name, Indian time).
- **Connect Google account** chooses which Google account's Drive keeps the backups (shown on screen).
- **Check connection** says clearly whether it works (account, folder, free space) or what is wrong.
- **Back up now** makes a backup at once. **Last backup** shows date/time, result, file link and size.
- **Keep backups for (days)**: 0 keeps everything.
- Access is limited to files the app creates (Google scope `drive.file`); it cannot read the rest of the Drive.
- The Google client secret and the connection token are stored encrypted and never shown again.
- Product photos are not included. Backups contain customer details: keep the Drive private.

## One-time Google setup (about 10 minutes, in the Google account that keeps the backups)
The steps are also shown in Settings under “Google app details”.
1. console.cloud.google.com → create a project (e.g. “SCW Backup”).
2. APIs & Services → Library → enable **Google Drive API**.
3. OAuth consent screen → External → app name, your email → **Publish app** (“In production”).
   In “Testing” Google ends the connection after 7 days.
4. Credentials → Create credentials → OAuth client ID → **Web application** → Authorised redirect URI:
   `https://scw-api.sharmila-cotton.workers.dev/api/backup/google/callback` (Settings shows the exact value).
5. Paste Client ID and Client secret in Settings → Save → **Connect Google account** → **Check connection**.

## Restore
1. Download the file from Drive and unzip: `gunzip SCW-backup_22-12-2026_23-50_IST.sql.gz`
2. Test on a scratch local database first:
   `npx wrangler d1 execute scw-db --local --file SCW-backup_22-12-2026_23-50_IST.sql`
3. Restoring into the LIVE database overwrites data: only on purpose, after a fresh backup.

## Manual backup from a computer (optional)
`backend/scripts/backup-to-drive.sh` exports with wrangler and uploads with rclone (needs `wrangler login` and an
rclone remote `gdrive`). Not needed for the nightly backup.
