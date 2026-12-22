# Deployment (all free tiers)

## 1. API + database — Cloudflare (Workers + D1)
Free-plan limits (check the Cloudflare pricing page for current values): Workers 100,000 requests/day;
D1 5 GB storage, 5 million rows read/day and 100,000 rows written/day. That is far more than a billing
office needs. Queries are paginated and indexed to keep reads low.

```bash
cd backend
npm install
npx wrangler login
npx wrangler d1 create scw-db            # copy database_id into wrangler.toml
npx wrangler d1 migrations apply scw-db --remote
npx wrangler secret put JWT_SECRET        # paste a long random string (e.g. `openssl rand -hex 32`)
# Optional images (R2 free tier: 10 GB). Enable R2 in the dashboard first (Cloudflare may ask for a card even on free tier):
npx wrangler r2 bucket create scw-images  # or delete the [[r2_buckets]] block in wrangler.toml
npx wrangler deploy                       # → https://scw-api.<subdomain>.workers.dev
```
After the website is live, set `ALLOWED_ORIGINS` in `wrangler.toml` to the Render URL (and custom domain) and deploy again.

Without R2, image upload returns "not configured" and staff paste an image URL instead.

## 2. Website — Render (Static Site, free)
1. Push the repo to GitHub/GitLab.
2. Render → New → **Blueprint** (uses `website/render.yaml`) or **Static Site** with:
   - Root directory: `website` · Build: `npm ci && npm run build` · Publish: `dist`
   - Rewrite rule: `/*` → `/index.html`
   - Env var: `VITE_API_URL=https://scw-api.<subdomain>.workers.dev`
3. Open `https://<site>.onrender.com/portal` → first-run setup creates the admin account.
4. Optional custom domain (e.g. sharmilacottonwest.in) in Render → Settings → Custom Domains.

## 3. Android app
```bash
cd mobile_app
flutter build apk --release --dart-define=API_URL=https://scw-api.<subdomain>.workers.dev
# APK: build/app/outputs/flutter-apk/app-release.apk
```
For a Play Store release, create an upload keystore and configure `android/key.properties` (see mobile_app/README.md).

## Backups
Automatic nightly backup to Google Drive (23:50 IST), set up in Settings → Google Drive backup: see [BACKUP.md](BACKUP.md).

`npx wrangler d1 export scw-db --remote --output backup-YYYY-MM-DD.sql`. Run it weekly. D1 Time Travel also allows point-in-time restore (7 days on the free plan, 30 on paid).
