# Deploy: API on Vercel, website on Render, data on Cloudflare

```
Website (Render, static)  ──►  API (Vercel Edge Function)  ──►  Cloudflare D1 (database)  +  Workers KV (photos)
Android app  ─────────────────────┘                          (over the Cloudflare REST API)
```

The API code is the same as the Cloudflare Worker (`backend/src`). `backend/api/index.js` runs it on Vercel, and
`backend/vercel/cloudflare-http.js` reaches D1 and KV through Cloudflare's REST API.

> **Licence note:** Vercel's free Hobby plan is for personal, non-commercial use. A business system should run on
> **Vercel Pro**. Render's free static site may be used commercially. Check the current terms on both sites.
>
> **Trade-offs vs running the API on Cloudflare Workers:**
> - every database call makes an extra internet hop
> - Cloudflare's REST API is rate-limited (about 1,200 requests per 5 minutes per user token), so it suits a billing office, not heavy traffic
> - multi-step saves are not atomic
>
> The Cloudflare Worker deployment (`wrangler deploy`) still works and can be switched back at any time.

## 1. Cloudflare (once)
The D1 database `scw-db` already exists with its tables.
```bash
cd backend
npx wrangler d1 migrations apply scw-db --remote      # applies 0003 (manual GST) if not yet applied
npx wrangler kv namespace create scw-images           # note the "id" it prints
```
Create an **API token**: dash.cloudflare.com → My Profile → API Tokens → Create Token → Custom token.
- Permissions: **Account › D1 › Edit** and **Account › Workers KV Storage › Edit**
- Account resources: only this account

Copy the token straight into Vercel (step 2). Don't paste it in chat or commit it.

You will need:
- **Account ID:** Cloudflare dashboard → right sidebar, or `npx wrangler whoami`
- **D1 database ID:** `40537971-ed60-4ea0-b6b9-48d067c8e518`
- **KV namespace ID:** from the command above

## 2. Vercel (API)
1. vercel.com → Add New → Project → import the GitHub repo.
2. **Root Directory: `backend`**. Framework preset: **Other**. No build command.
3. Environment variables (Production):

| Name | Value |
|---|---|
| `CF_ACCOUNT_ID` | your Cloudflare account ID |
| `CF_API_TOKEN` | the token from step 1 |
| `CF_D1_DATABASE_ID` | `40537971-ed60-4ea0-b6b9-48d067c8e518` |
| `CF_KV_NAMESPACE_ID` | the KV id from step 1 |
| `JWT_SECRET` | a long random string (`openssl rand -hex 32`); a *new* one, not shared anywhere |
| `ALLOWED_ORIGINS` | your Render URL, e.g. `https://sharmila-cotton-west.onrender.com` (use `*` until you know it) |

4. Deploy. Test `https://sharmila-cotton-west-backend-nine.vercel.app/api/health`, which should return `{"ok":true}`.

## 3. Render (website)
1. render.com → New → **Blueprint** → the repo → blueprint file `website/render.yaml`.
   (Or New → Static Site: root `website`, build `npm ci && npm run build`, publish `dist`, rewrite `/*` → `/index.html`.)
2. Set `VITE_API_URL` = `https://sharmila-cotton-west-backend-nine.vercel.app` (already set in `website/render.yaml`, no trailing slash).
3. Deploy, open `/portal`, and create the first admin on the setup screen.
4. Put the Render URL into Vercel's `ALLOWED_ORIGINS` and redeploy the API.

## 4. Android app
Build with the Vercel URL: see `mobile_app/README.md` or the commands in the project README.

## Tested
`backend/api/index.js` was run locally against a SQLite stand-in for the Cloudflare REST API (30-11-2026). The following passed:
- setup and login
- Gujarati/English names and Gujarati search
- automatic and manual GST bills
- duplicate re-send protection
- CSV export and the dashboard
- photo upload and download
- e-way bill validation and translation

It has not yet been run on Vercel itself.
