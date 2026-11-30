# SCW API (Cloudflare Worker) — contract for website & Android app

Base URL: `https://scw-api.<your-subdomain>.workers.dev` (local: `http://localhost:8787`).
Auth: `Authorization: Bearer <token>` from `/api/auth/login`. Errors: `{ "error": "message" }` with 4xx/5xx.
Dates are `YYYY-MM-DD` in the API; show them as `DD-MM-YYYY` in the UI. Money in INR.

## Public (no login)
| Method | Path | Notes |
|---|---|---|
| GET | `/api/public/site` | company_name, tagline, address, city, state, pincode, phone, email, gstin, maps_url, about, whatsapp |
| GET | `/api/public/products` | visible products: id, name, slug, category, description, unit, image_url |
| GET | `/api/public/gallery?type=product\|memory` | id, type, title, caption, album, image_url, taken_on |
| POST | `/api/public/inquiry` | `{name, phone?, email?, message}` (phone or email required) |
| GET | `/api/files/:key` | image from R2 |

## Auth
| GET `/api/auth/status` → `{needs_setup}` | POST `/api/auth/setup` `{name, username, password}` (first admin only) |
|---|---|
| POST `/api/auth/login` `{username, password}` → `{token, user:{id,name,username,role}}` | GET `/api/auth/me` |
| POST `/api/auth/change-password` `{old_password, new_password}` | |

## Master data (login) — `products`, `gallery`, `parties`
`GET /api/{x}?q=search&<field>=value`, `GET /api/{x}/:id`, `POST /api/{x}`, `PUT /api/{x}/:id`, `DELETE /api/{x}/:id`
- product: name*, category, description, hsn, unit (KGS/QTL/BAGS/BALES/NOS), rate, gst_rate, image_url, show_on_website (0/1), sort_order
- gallery: type (`product`|`memory`), title, caption, album, image_url*, product_id, taken_on, sort_order
- party: name*, gstin (state_code auto-filled from first 2 digits), address, city, state, state_code, pincode, phone, email
- `POST /api/uploads` multipart `file` (+ `folder=memory|product`) → `{key, url}`. Returns 501 if R2 not set up → let user paste an image URL.
- Users (admin): `GET/POST /api/users`, `PUT /api/users/:id` `{name?, role?, active?, password?}`
- Settings: `GET /api/settings`, `PUT /api/settings` (admin) — keys: company_name, tagline, address, city, state, state_code, pincode, gstin, pan, phone, email, whatsapp, about, bank_name, bank_account, bank_ifsc, bank_branch, bill_prefix, terms, maps_url
- Inquiries: `GET /api/inquiries`, `PUT /api/inquiries/:id {handled:1}`

## Bills
- `GET /api/dashboard` → `{today:{bills,total}, month:{…}, all_time:{bills,total,unpaid}, monthly:[{month,bills,total}], top_parties:[…], pending_eway_over_50k}`
- `GET /api/bills` filters: `q` (bill no/party/vehicle/EWB/GSTIN), `from`, `to`, `party_id`, `status` (draft|final|cancelled), `payment_status` (unpaid|partial|paid), `eway` (yes|no), `source` (web|app), `min`, `max`, `sort` (date_desc|date_asc|total_desc|total_asc), `page`, `limit` (≤200)
  → `{items:[…], page, limit, count, pages, summary:{bills, taxable, tax, total}}` (summary excludes cancelled)
- `GET /api/bills/export?<same filters>[&items=1]` → CSV download (opens in Excel)
- `GET /api/bills/:id` → bill + `items[]`
- `POST /api/bills` body:
  ```json
  { "bill_date":"2026-11-30", "party_id":1, "party_name":"…", "party_gstin":"…", "party_address":"…", "party_city":"…",
    "party_state":"…", "party_state_code":"24", "party_pincode":"383001", "party_phone":"…",
    "ship_to":"…", "ship_pincode":"…", "ship_state_code":"…",
    "vehicle_no":"GJ09AB1234", "transporter_name":"…", "transporter_id":"…", "transport_mode":"1", "distance_km":0, "lr_no":"…", "lr_date":"…",
    "discount":0, "freight":0, "notes":"…", "status":"final", "payment_status":"unpaid",
    "source":"app", "client_ref":"<uuid from app — makes 'Send to Website' safe to retry>",
    "items":[{"product_id":1,"description":"…","hsn":"5202","bags":20,"qty":1000,"unit":"KGS","rate":95,"gst_rate":5}] }
  ```
  If `party_id` is given, missing party fields are filled from the party master. Server computes all totals:
  amount = qty×rate; taxable = subtotal − discount + freight; CGST+SGST when place of supply state code = company state code (24), else IGST; total rounded to the rupee (`round_off`).
  Response includes `duplicate: true` if `client_ref` already existed.
- `PUT /api/bills/:id` (same body; blocked if cancelled or EWB generated) · `PATCH /api/bills/:id/payment {payment_status}`
- `POST /api/bills/:id/cancel` · `DELETE /api/bills/:id` (admin, drafts only)

### E-way bill
- `POST /api/bills/:id/eway-bill` → 
  - `422 {ok:false, errors:[…]}` missing data (GSTIN, PIN codes, vehicle, HSN…)
  - `{ok:true, mode:"api", eway_bill_no, eway_bill_date, eway_valid_upto, bill}` when a GSP is configured
  - `{ok:true, mode:"json", filename, portal, json}` otherwise → UI downloads `json` as `filename` and shows
    "Upload on ewaybillgst.gov.in → Generate Bulk, then enter the EWB number"
- `PUT /api/bills/:id/eway-bill {eway_bill_no (12 digits), eway_bill_date?, eway_valid_upto?}` — save number
- `GET /api/bills/:id/eway-json` — re-download the JSON

Bill record fields include: bill_no (e.g. `SCW/2026-27/0001`), subtotal, discount, freight, taxable_value, cgst, sgst, igst, is_igst, round_off, total, status, payment_status, eway_bill_no, eway_status (none|json_exported|generated|cancelled), source.

## Gujarati / English (bilingual) — added
- New fields: `parties.name_gu`, `products.name_gu`, `bills.party_name_gu`, `bill_items.description_gu`.
  Settings: `company_name_gu` (default "શર્મિલા કોટન વેસ્ટ"), `bill_language` = `both` (default) | `gu` | `en`.
- `POST /api/translate {text, to?: 'gu'|'en', kind?: 'name'|'product'}` → `{to, suggestions:[…]}` (direction auto-detected).
  Dictionary + learned words + rule-based transliteration. Names are transliterated (રમેશભાઈ પટેલ ⇄ Rameshbhai Patel).
- Server guarantees both names: on create, if only one language is given (in either field), the other is filled.
  On update, it fills the missing one only when the payload contains both keys (send `name` and `name_gu` together from forms).
  Spacing/punctuation is normalised (single spaces, "Pvt. Ltd.", commas) in both scripts.
- **Learning:** when a party/product is saved with both names typed/corrected and the word counts match, the word pairs are
  stored (`translit_words`) and used in future suggestions, so the system learns the business's own spellings.
- Search `q` on parties, products and bills matches English and Gujarati.
- Bill items: if `product_id` is given, `description`/`description_gu` default to the product's names. Free-text items get
  the other language auto-filled.
