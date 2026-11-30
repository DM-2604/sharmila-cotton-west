# E-Way Bill — how the "Create E-Way Bill" button works

## Today (no GSP account): JSON mode
1. Open a final bill → **Create E-Way Bill**.
2. The system checks the data: company GSTIN and PIN, party PIN and state code, vehicle no. or transporter ID, HSN on every item.
3. It downloads `EWB-<bill no>.json` in the official NIC bulk-upload format.
4. Log in to https://ewaybillgst.gov.in → e-Waybill → **Generate Bulk** → upload the file.
5. Enter the 12-digit EWB number back on the bill. It then prints on the invoice and shows "E-way generated".

## Fully automatic: API mode
NIC does not give the API directly to most businesses. It goes through a **GST Suvidha Provider (GSP)**, for example
Masters India, ClearTax, IRIS or Cygnet (compare their pricing; most charge per e-way bill or have a yearly plan).

1. Sharmila Cotton West signs up with a GSP and creates **API user credentials** on the e-way bill portal
   (Registration → For GSP).
2. Fill in `callGsp()` in `backend/src/ewaybill.js` per that provider's documentation. Test it on their sandbox.
3. Store credentials as Cloudflare secrets. Never put them in code, in the app, or in chat:
   ```bash
   npx wrangler secret put EWB_API_BASE
   npx wrangler secret put EWB_CLIENT_ID
   npx wrangler secret put EWB_CLIENT_SECRET
   npx wrangler secret put EWB_USERNAME
   npx wrangler secret put EWB_PASSWORD
   npx wrangler secret put EWB_GSTIN
   ```
4. Set `EWB_PROVIDER = "<provider>"` in `wrangler.toml` and deploy. The same button now returns the EWB number
   and its validity instantly.

## Notes to confirm with the client's CA
- **When an e-way bill is required:** the value threshold (₹50,000 is the general rule), the intra-state rules for Gujarat, and
  any exemption for their specific goods. The dashboard only *flags* bills ≥ ₹50,000 without an EWB. It does not decide.
- **E-invoicing:** if aggregate turnover crosses the e-invoice threshold, the e-way bill is generated from the IRN
  (e-invoice) instead. That would need an e-invoice integration, which is not built yet.
- **Bulk JSON version:** the version string (`1.0.0621`) must match the portal's current bulk tool. Check it on first use.
