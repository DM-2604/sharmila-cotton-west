# Daily database backup to Google Drive

Every night at **23:50 (India time)** the live database (`scw-db`: bills, customers, products, settings,
users) is exported, compressed and uploaded to Google Drive:

```
My Drive / SCW-Backups / 2026 / 12 / scw-db-2026-12-22_2350.sql.gz
```

It runs on GitHub's servers (`.github/workflows/daily-db-backup.yml`), so the laptop can be off.
Script: `backend/scripts/backup-to-drive.sh`. Product photos (KV) are not part of this backup.

The backup contains customer details and password hashes: keep the Drive folder private.

## One-time setup (about 15 minutes; do it yourself, never paste tokens into chats)

### 1. Google Drive access (rclone)
```bash
sudo -v ; curl https://rclone.org/install.sh | sudo bash
rclone config
#   n  (new remote) → name: gdrive → storage: drive
#   client_id / client_secret: leave empty → scope: 3 (drive.file: only files rclone creates)
#   root_folder_id / service_account_file: empty → advanced config: n → auto config: y (browser opens, allow)
#   shared drive: n → y (keep) → q
rclone mkdir gdrive:SCW-Backups && rclone lsd gdrive:     # check: SCW-Backups is listed
```

### 2. Cloudflare API token
Cloudflare dashboard → My Profile → API Tokens → Create Token → **Custom token**:
permission **Account · D1 · Edit**, account = the one with `scw-db`. Copy the token once.
Account ID: Cloudflare dashboard → Workers & Pages → right-hand side "Account ID".

### 3. GitHub secrets
GitHub → `DM-2604/sharmila-cotton-west` → Settings → Secrets and variables → Actions → New repository secret:

| Name | Value |
|---|---|
| `CLOUDFLARE_API_TOKEN` | the token from step 2 |
| `CLOUDFLARE_ACCOUNT_ID` | the account ID |
| `RCLONE_CONFIG` | the whole output of `cat ~/.config/rclone/rclone.conf` |

### 4. Test
GitHub → Actions → **Daily DB backup to Google Drive** → Run workflow. After about a minute the file appears
in Drive. GitHub emails the repo owner if a nightly run fails.

## Run it by hand / on this laptop
```bash
cd ~/Videos/sharmila-cotton-west/backend && scripts/backup-to-drive.sh      # uses `wrangler login`
```
Laptop instead of GitHub (only runs when the laptop is on): `crontab -e` and add
```
50 23 * * * cd $HOME/Videos/sharmila-cotton-west/backend && ./scripts/backup-to-drive.sh >> $HOME/scw-backup.log 2>&1
```

## Keep only recent backups
Set `RETENTION_DAYS` in the workflow (e.g. `'365'`). Default `0` keeps everything (each file is small).

## Restore
```bash
rclone copy gdrive:SCW-Backups/2026/12/scw-db-2026-12-22_2350.sql.gz .
gunzip scw-db-2026-12-22_2350.sql.gz
# Test first on a scratch local DB:
npx wrangler d1 execute scw-db --local --file scw-db-2026-12-22_2350.sql
# Restoring into the LIVE database overwrites data: ask before doing it.
```
