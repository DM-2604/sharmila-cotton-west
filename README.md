# Sharmila Cotton West — Website, Billing Portal & Android App

**Client:** SHARMILA COTTON WEST, GIDC, Motipura, Himatnagar, Gujarat 383001
**Delivered by:** Caret IT Solutions

## What's inside

```
sharmila-cotton-west/
├── backend/            Cloudflare Worker API + D1 database (free plan)
│   ├── src/index.js      router: auth, products, gallery, parties, users, settings, uploads, public site API
│   ├── src/bills.js      bill maths (GST/IGST, round-off), numbering, filters, CSV export, dashboard
│   ├── src/ewaybill.js   e-way bill: NIC payload, bulk JSON export, GSP adapter template
│   ├── src/util.js       JWT, password hashing, helpers
│   ├── migrations/       D1 schema (SQL)
│   └── wrangler.toml
├── website/            React + Vite site (public pages + /portal) → Render Static Site
├── mobile_app/         Flutter Android app "SCW Billing"
├── design/             Approved bill design (HTML template + sample PDF)
└── docs/               API contract, colour palette, deployment, e-way bill guide
```

## How it fits together

```
 Website (Render)  ─┐
                    ├──►  Cloudflare Worker API  ──►  D1 (SQLite)   bills, products, parties, gallery, users
 Android app       ─┘            │                  R2 (optional)  product & memory photos
                                 └──► GSP e-way bill API (once credentials are configured)
```

Both the website and the app use the same API and database, so a bill made in the app ("Send to Website") appears
instantly in the website portal, and the other way round.

## Quick start (local)
1. `cd backend && npm install && cp .dev.vars.example .dev.vars` (set a long random `JWT_SECRET`)
2. `npm run db:local && npm run dev` → API on http://localhost:8787
3. `cd ../website && npm install && npm run dev` → open `/portal` and create the first admin
4. `cd ../mobile_app && flutter pub get && flutter run`

Deployment: see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). E-way bill: see [docs/EWAY_BILL.md](docs/EWAY_BILL.md).

## Open items (needed from Sharmila Cotton West)
- [ ] GSTIN, PAN, phone, email, WhatsApp number
- [ ] Bank details for the bill (bank, account no., IFSC, branch)
- [ ] Bill terms & conditions, and a copy of the current bill (to match fields/format)
- [ ] Logo (a placeholder cotton-boll mark is used for now)
- [ ] Product list with HSN codes and GST rates, product photos, memory photos, About text
- [ ] E-way bill: choice of GSP provider and API credentials (set as server secrets, never shared in chat)
- [ ] Google Maps listing currently shows **"Permanently closed"**. The owner should correct it in Google Business Profile.
