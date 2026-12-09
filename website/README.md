# Sharmila Cotton West – Website & Staff Portal

Public marketing site (3D cotton hero, products, gallery, memories, contact) and an internal staff portal
(`/portal`) for billing, e-way bills, customers, products, gallery and settings. Built with Vite + React 18,
React Router and three.js (@react-three/fiber + drei). Deploys as a free **Render Static Site**.

The API is the Cloudflare Worker in `../backend` (contract: `../docs/API.md`).

## Local development

Requirements: Node 18+ (Node 20 recommended) and the API running locally (`cd ../backend && npx wrangler dev`, port 8787).

```bash
cd website
cp .env.example .env          # VITE_API_URL=http://localhost:8787
npm ci
npm run dev                   # http://localhost:5173
```

- Public site: `/`, `/about`, `/products`, `/gallery`, `/memories`, `/contact`
- Staff portal: `/portal`. On a brand-new database the portal shows a **first-time setup** screen to create the first admin.

Production build check:

```bash
npm run build && npm run preview   # http://localhost:4173
```

## Deploy on Render (free Static Site)

1. Push the repository to GitHub/GitLab.
2. In Render: **New → Blueprint**, pick the repo and set the Blueprint file path to `website/render.yaml`
   (or create a **Static Site** manually with the same settings):
   - Root directory: `website`
   - Build command: `npm ci && npm run build`
   - Publish directory: `dist`
   - Rewrite rule: `/*` → `/index.html` (needed so `/portal/...` and other routes load on refresh)
3. Set the environment variable **`VITE_API_URL`** to your API URL: `https://sharmila-cotton-west-backend-nine.vercel.app`
   (no trailing slash; already set in `website/render.yaml`). It is baked in at build time, so redeploy after changing it.
4. After the first deploy, add the Render URL (and any custom domain) to `ALLOWED_ORIGINS` in `backend/wrangler.toml`
   and redeploy the Worker, so the browser is allowed to call the API.

## Folder structure

```
src/
  main.jsx, App.jsx              routes (public pages + lazy-loaded portal)
  components/                    header/footer, Modal, Lightbox, Combo (searchable picker), BiNameFields,
                                 PartyForm, ImageField, BillDocument (A4 bill), contexts (site, auth, toast)
  three/                         HeroCanvas (lazy loader + static fallback), CottonScene (procedural bolls)
  pages/site/                    Home, About, Products, Gallery, Memories, Contact, NotFound
  pages/portal/                  Login/Setup, Dashboard, Bills, BillForm, BillView, BillsPrint, Parties,
                                 Products, GalleryAdmin, Inquiries, Users, Settings
  lib/                           api (fetch wrapper, token, downloads), format (en-IN money, DD-MM-YYYY),
                                 numberToWords (lakh/crore), taxSummary (HSN-wise), billCalc (live preview),
                                 states (GST state codes), text (Gujarati/English helpers)
  styles/                        base (tokens), site, portal, bill (print CSS)
```

## Notes

- **Login token** is kept in `localStorage` (`scw_token`); access is wrapped in try/catch so blocked storage does not break the site.
- **Bills:** the form shows a live total preview that mirrors `backend/src/bills.js`; the server recalculates on save.
  Item rows have no HSN/GST inputs: HSN and GST % come from the selected product (product master) and are still sent.
  The printed bill shows the HSN tax summary and CGST/SGST/IGST only when the bill carries tax, and the title is
  "TAX INVOICE" or "INVOICE" accordingly.
- **Print / PDF:** "Print" and "Download PDF" open the browser print dialogue with A4 print CSS (choose *Save as PDF*).
  Bulk print: tick bills in the list → *Print selected*.
- **Gujarati:** customer and product names are bilingual. Typing in one name field suggests the other via `/api/translate`.
  The printed bill follows Settings → *Names on printed bills* (`both` / `gu` / `en`). Gujarati uses Noto Sans Gujarati.
- **E-way bill:** without a GSP the portal downloads the NIC bulk JSON; upload it on ewaybillgst.gov.in →
  e-Waybill → Generate Bulk, then save the 12-digit EWB number on the bill.
- **Images:** uploads go to R2 via `/api/uploads`. If R2 is not configured (HTTP 501) the form asks for an image URL instead.
- Placeholder values in Settings written in square brackets (e.g. `[Bank – to be added]`) are hidden on the public site
  and shown in italics on bills until replaced.
