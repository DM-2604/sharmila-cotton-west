# SCW Billing — Android app (Flutter)

Internal staff app for **SHARMILA COTTON WEST**, Himatnagar (Gujarat): billing, e-way bills,
customers, products and the website gallery. It talks to the SCW API (Cloudflare Worker + D1);
the contract is in `../docs/API.md`.

## Features

- **Splash → Login** (token kept in shared_preferences).
- **Dashboard**: today / month / all-time / unpaid cards, monthly sales chart, top customers,
  warning for bills of ₹50,000+ without an e-way bill, local drafts not yet sent, quick actions.
- **Bills**: search, filter sheet (dates, customer, status, payment, e-way, app/website, amount range, sort),
  summary strip for the filtered set, infinite scroll, pull-to-refresh, **CSV export** (with or without items)
  to the share sheet. A **"Drafts (not yet sent)"** section lists bills saved only on the phone.
- **New / edit bill**: searchable customer picker with "+ New customer", product picker per item
  (fills description, unit, rate; HSN and GST % travel silently from the product), qty/rate,
  discount, freight, transport (vehicle in capitals, transporter, ID, mode, distance, LR, ship-to) and a
  **live total preview** mirroring `backend/src/bills.js` (IGST when place of supply ≠ company state, else
  CGST + SGST; rounded to the rupee). There is no Bags field (the API column stays; the app omits it, so it is 0).
- **CGST / SGST / IGST: automatic, but editable.** The totals card shows the three amounts, pre-filled from the
  live calculation (`lib/core/tax.dart`), with the effective GST %. Typing in any of them sets `tax_manual: true`
  and shows a **Manual** chip; the live total and round-off follow the typed amounts. **Auto** recalculates and
  sets `tax_manual: false`. The payload sends `tax_manual` (+ `cgst`, `sgst`, `igst` when manual); local drafts
  and "Send to Website" carry them, and editing a saved manual bill keeps its amounts.
- **Back** (app-bar arrow or Android back) on a changed bill asks **Save draft / Discard / Stay**
  (editing a saved bill: **Update bill / Discard / Stay**).
- **Local drafts + "Send to Website"**: each new bill gets a `client_ref` UUID once. "Send to Website" first saves
  the draft on the phone, then posts it with `source: "app"` + `client_ref`. Retries never duplicate — the server
  answers `duplicate: true` with the existing bill. On success the draft is removed and the bill opens.
- **Bill detail**: Print (`Printing.layoutPdf`), Share PDF (WhatsApp etc.), Edit, Cancel, payment status,
  Delete (admin, server drafts only), and **Create E-Way Bill**:
  - `mode: api` → shows the EWB number;
  - `mode: json` → saves the NIC JSON, opens the share sheet, shows the portal steps
    (ewaybillgst.gov.in → e-Waybill → Generate Bulk) and a 12-digit EWB number field (PUT to the API);
  - `422` → list of what to fix.
- **Products**: list, add/edit/delete, photo via camera/gallery → `POST /api/uploads`
  (on `501` you can paste an image URL), show-on-website switch. HSN and GST % live here (needed for the e-way JSON).
- **Gallery**: Product photos / Memories tabs; add with title, caption, album, date (and optional product link); delete.
- **Customers**: list and CRUD; GSTIN fills the state automatically.
- **Settings**: API URL (with connection test), user, change password, log out. Admins also edit the
  company profile, bank details, terms, `company_name_gu` and the **bill language** (both / ગુજરાતી / English).

### Gujarati + English

- Customer and product forms have **Name (English)** and **નામ (ગુજરાતી)**. After 600 ms (or on leaving the
  field) the app calls `POST /api/translate` and fills the *other* field — only if it is empty or was itself
  auto-filled; a "suggested" chip marks it. Both `name` and `name_gu` are always sent.
- Pickers and lists show one line, Gujarati first: `રમેશભાઈ પટેલ · Rameshbhai Patel  ·  Himatnagar`.
  Search filters locally on both scripts (case-insensitive, whitespace-normalised) and also queries the server `q`.
- Text inputs are trimmed and inner spaces collapsed before sending.

### Bill PDF

`lib/services/pdf_service.dart` reproduces `../design/bill-template.html` with the `pdf` package in the
"Cloud & Sage" theme: sage title bar with a sand rule, meta grid, Bill To / Ship To, items table
(#, Description, Qty, Rate, Amount), amount in words (Indian system: lakh/crore), HSN-wise tax summary and
CGST/SGST/IGST rows **only when the bill carries tax**, title "TAX INVOICE" (tax > 0) or "INVOICE", sage Grand
Total box on a sand rule, bank details, terms, signatory, forest footer, and a "CANCELLED" stamp for cancelled
bills. The PDF always prints the **stored** tax amounts. For a manual-tax bill the HSN summary drops the per-rate
columns, spreads the stored CGST/SGST/IGST over the HSN groups (in proportion to their calculated tax; rounding goes
to the largest group) and adds a Total row, so it ties exactly to the bill totals; each tax row is labelled with its
effective rate. Company details, including the phone, come from `/api/settings`. Fonts (Plus Jakarta Sans,
Noto Sans Gujarati) are bundled in `assets/fonts`, so it works offline and prints ₹.

**Gujarati in the PDF.** The Dart `pdf` package has no OpenType shaping for Indic scripts, so Gujarati
conjuncts and matras (ક્ષ, પ્રા, શ્રી, the િ reordering) would break if drawn as PDF text. The app therefore
renders Gujarati with Flutter's own text engine: the layout stays vector (English and numbers are real,
selectable PDF text), and every string that contains Gujarati is shaped by SkParagraph + HarfBuzz
(`lib/services/text_raster.dart`) and embedded as a 5× PNG at its exact size. The builder runs two passes:
pass 1 collects the Gujarati strings the layout needs, they are rasterised, and pass 2 builds the final PDF.
`bill_language` decides what is shown: `both` = Gujarati with English below (customer name, item descriptions)
plus `company_name_gu` under the company name; `gu` = Gujarati only; `en` = English only.
Trade-off: Gujarati text in the PDF is not selectable or searchable.

### Look and feel

Theme "Cloud & Sage" (`../docs/COLOR_PALETTE.md`, preview `../design/themes/theme-sage.png`): cloud background,
white cards with radius 16–20 and soft shadows, sage `#3F7D6B` primary, sand `#D9A85B` accent (decorative only),
the sage → sand gradient on highlight cards and the current month's bar, Plus Jakarta Sans with Noto Sans Gujarati
as fallback. The dashboard greets "Good morning / afternoon / evening, <name>" with the weekday and DD-MM-YYYY date.
Gradient cards carry a faint diamond-and-rosette texture drawn after the cotton mattress cover print
(`../design/product-photos/mattress-cover-print.jpg`); it is painted in code, so no image is bundled.
The launcher icon uses the gradient background and the native launch screen is cloud, matching the Flutter splash.

## Setup

Requirements: Flutter 3.38+ (Dart 3.10), Android SDK (API 34/36), Java 17.

```bash
cd mobile_app
flutter pub get
flutter analyze
flutter test
```

Run against the local API (`wrangler dev` on port 8787) in the Android emulator — `10.0.2.2` is the emulator's
alias for your computer:

```bash
flutter run                                                  # uses http://10.0.2.2:8787
flutter run --dart-define=API_URL=http://192.168.1.20:8787   # real phone on the same Wi-Fi
```

### API URL

- Build-time default: `https://sharmila-cotton-west-backend-nine.vercel.app`
  (override with `--dart-define=API_URL=http://10.0.2.2:8787` for local emulator dev).
- Changeable at runtime: **Settings → Server (API URL)** or the "Server" link on the login screen
  (stored in shared_preferences; "Reset" returns to the build default).
- Plain `http://` only works in **debug/profile** builds (`android/app/src/debug|profile` manifest +
  network security config). Release builds are HTTPS-only.

## Release APK

1. Create an upload keystore (once) and keep it safe — **never commit it**:
   ```bash
   keytool -genkey -v -keystore ~/scw-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias scw
   ```
2. Create `android/key.properties` (git-ignored):
   ```
   storePassword=...
   keyPassword=...
   keyAlias=scw
   storeFile=/home/<you>/scw-upload.jks
   ```
3. In `android/app/build.gradle.kts`, load `key.properties` into a `signingConfigs { create("release") { … } }`
   block and point `buildTypes.release.signingConfig` at it (it currently uses the debug key so
   `flutter run --release` works).
4. Build:
   ```bash
   flutter build apk --release --dart-define=API_URL=https://sharmila-cotton-west-backend-nine.vercel.app
   # smaller files, one per CPU type:
   flutter build apk --release --split-per-abi --dart-define=API_URL=https://sharmila-cotton-west-backend-nine.vercel.app
   ```
   Output: `build/app/outputs/flutter-apk/app-release.apk`.

## Tests

| File | What it checks |
|---|---|
| `test/number_to_words_test.dart` | Indian number words (155555 → "One Lakh Fifty-Five Thousand Five Hundred Fifty-Five") |
| `test/tax_test.dart` | Mirrors the server: 1000.5 kg × ₹95 @ 5 %, ₹500 freight, inter-state → IGST 4777.38, total 100325, round-off 0.12; CGST/SGST split; no GST; discount spread; HSN summary; manual tax (CGST 300 + SGST 300 on 10,000 → 10,600), Auto ignores typed amounts, HSN rows tie to stored totals |
| `test/bilingual_test.dart` | One-line bilingual label, bilingual search filter, space cleaning, `bill_language` |
| `test/bill_pdf_test.dart` | Generates sample PDFs into `build/test_output/` (IGST, no GST, bilingual, Gujarati only, manual tax); with `pdftotext` installed it also checks there is no Bags column and the manual HSN summary ties |
| `test/ui_smoke_test.dart` | Boots the app on a mock API, drives the screens and saves screenshots to `build/screenshots/`: manual GST + Manual chip + Auto reset + payload, back dialog (Stay / system back → Save draft), editing a manual bill, and a 360dp-wide pass that fails on any overflow |
| `test/live_api_test.dart` | Optional, against a running API: login, translate, bilingual search, client preview = server totals, PDF of a real bill, `client_ref` idempotency, manual-tax create → Auto update |

Render a generated PDF to compare it with the design:

```bash
flutter test test/bill_pdf_test.dart
pdftoppm -png -r 80 -singlefile build/test_output/app-bill-gujarati.pdf /tmp/app-bill
```

Live test (credentials only from the environment, never in code):

```bash
SCW_API_URL=http://localhost:8787 SCW_USER=admin SCW_PASS='…' flutter test test/live_api_test.dart
# add SCW_LIVE_WRITE=1 to also create (and delete) a draft test bill
```

## Folder structure

```
lib/
  main.dart                 Providers, MaterialApp, splash → login/home gate
  core/
    theme.dart              "Cloud & Sage" palette (docs/COLOR_PALETTE.md), Material 3 theme, fonts, radii
    config.dart             API URL (dart-define default + shared_preferences)
    api_client.dart         JSON / multipart / download client, ApiException
    formatters.dart         ₹ with Indian grouping, DD-MM-YYYY, quantities
    number_to_words.dart    Indian system (thousand, lakh, crore)
    tax.dart                Client mirror of the server bill calculation + HSN summary
    bilingual.dart          clean(), bilingualLabel(), matchesQuery(), bill_language
    gst_states.dart         GST state codes, units, transport modes
  models/models.dart        User, Party, Product, GalleryItem, Bill, BillItem, filters, drafts
  services/
    auth_service.dart       Login session
    bills_service.dart      Bills, dashboard, export, e-way bill
    drafts_service.dart     Offline drafts + idempotent Send to Website
    products_service.dart   Products + image upload
    gallery_service.dart    Gallery
    parties_service.dart    Customers
    settings_service.dart   /api/settings cache
    translate_service.dart  /api/translate suggestions
    pdf_service.dart        Bill PDF (design/bill-template.html)
    text_raster.dart        Gujarati shaping via Flutter's text engine for the PDF
    share_service.dart      Save files, share sheet, print
  screens/
    splash/  login/  home/ (shell + dashboard)  bills/  products/  gallery/  parties/  settings/
  widgets/
    common.dart             Panels, badges, empty/error/loading states, dialogs
    pickers.dart            Customer and product selection sheets (bilingual search)
    bilingual_name_fields.dart  English + Gujarati name inputs with suggestions
    image_upload.dart       Camera/gallery upload with URL fallback
    brand.dart              Cotton boll mark, gradient logo tile, brand title, cover-print pattern
assets/fonts/               Plus Jakarta Sans, Noto Sans Gujarati (OFL licences included)
```

## Notes and upgrades

- **Token storage**: the login token is in shared_preferences (app-private storage). For stronger protection on
  rooted or shared devices, switch `AuthService` to `flutter_secure_storage` (Android Keystore); the change is
  confined to `auth_service.dart`.
- `pubspec.yaml` pins `image: 4.10.2` via `dependency_overrides`: `pdf 3.12` (the latest for Dart 3.10) caps
  `archive < 4.1`, but `image 4.11.0` needs a newer `archive`. Remove the override after upgrading Flutter and `pdf`.
- The live total is a preview; the server always recalculates and stores the amounts.
