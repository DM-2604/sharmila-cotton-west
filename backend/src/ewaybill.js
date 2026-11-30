// E-way bill: NIC payload builder + pluggable GSP adapter.
//
// Modes
//  - No GSP configured (default): POST /api/bills/:id/eway-bill returns the NIC bulk-upload JSON.
//    Upload it on https://ewaybillgst.gov.in (e-Waybill > Generate Bulk), then save the EWB number
//    back on the bill with PUT /api/bills/:id/eway-bill.
//  - GSP configured (EWB_PROVIDER + secrets): the Worker calls the provider and stores the EWB number.
//
// IMPORTANT: every GSP (Masters India, ClearTax, IRIS, Cygnet ...) has its own auth flow and URL.
// `callGsp()` below is a template. Fill in the auth and endpoint per your provider's documentation
// and test on their sandbox before switching it on. Secrets are set with `wrangler secret put`,
// never in code or in the app.
import { HttpError, json, body, r2 } from './util.js';
import { getBill, getSettings } from './bills.js';

const ddmmyyyy = iso => (iso ? iso.split('-').reverse().join('/') : '');
const UNIT_MAP = { KGS: 'KGS', KG: 'KGS', QTL: 'QTL', TON: 'TON', MT: 'TON', NOS: 'NOS', BAG: 'BAG', BAGS: 'BAG', BALE: 'BAL', BALES: 'BAL', PCS: 'PCS', MTR: 'MTR' };

export function buildEwbPayload(bill, s) {
  const fromState = Number(s.state_code) || 24;
  const toState = Number(bill.ship_state_code || bill.party_state_code) || fromState;
  return {
    supplyType: 'O',
    subSupplyType: '1',            // Supply
    docType: 'INV',
    docNo: bill.bill_no,
    docDate: ddmmyyyy(bill.bill_date),
    transactionType: 1,            // Regular
    fromGstin: s.gstin,
    fromTrdName: s.company_name,
    fromAddr1: s.address || '',
    fromAddr2: '',
    fromPlace: s.city || '',
    fromPincode: Number(s.pincode) || 0,
    fromStateCode: fromState,
    actFromStateCode: fromState,
    toGstin: bill.party_gstin || 'URP',
    toTrdName: bill.party_name,
    toAddr1: bill.ship_to || bill.party_address || '',
    toAddr2: '',
    toPlace: bill.party_city || '',
    toPincode: Number(bill.ship_pincode || bill.party_pincode) || 0,
    toStateCode: Number(bill.party_state_code) || toState,
    actToStateCode: toState,
    totalValue: r2(bill.taxable_value),
    cgstValue: r2(bill.cgst),
    sgstValue: r2(bill.sgst),
    igstValue: r2(bill.igst),
    cessValue: 0,
    cessNonAdvolValue: 0,
    otherValue: r2(bill.round_off),
    totInvValue: r2(bill.total),
    transMode: String(bill.transport_mode || '1'),
    transDistance: String(bill.distance_km || 0),   // 0 = let the portal auto-calculate by PIN codes
    transporterId: bill.transporter_id || '',
    transporterName: bill.transporter_name || '',
    transDocNo: bill.lr_no || '',
    transDocDate: ddmmyyyy(bill.lr_date),
    vehicleNo: bill.vehicle_no || '',
    vehicleType: 'R',
    itemList: bill.items.map(it => ({
      itemNo: it.line_no,
      productName: it.description,
      productDesc: it.description,
      hsnCode: Number(String(it.hsn || '').replace(/\D/g, '')) || 0,
      quantity: it.qty,
      qtyUnit: UNIT_MAP[String(it.unit).toUpperCase()] || 'OTH',
      taxableAmount: r2(it.amount),
      cgstRate: bill.is_igst ? 0 : it.gst_rate / 2,
      sgstRate: bill.is_igst ? 0 : it.gst_rate / 2,
      igstRate: bill.is_igst ? it.gst_rate : 0,
      cessRate: 0,
      cessNonadvol: 0,
    })),
  };
}

// Bulk-upload file format used by the portal's "Generate Bulk" option.
// Check the current version string in the NIC bulk tool before first use.
export function toBulkFile(payload) {
  const { actFromStateCode, actToStateCode, transactionType, otherValue, cessNonAdvolValue, ...rest } = payload;
  return {
    version: '1.0.0621',
    billLists: [{
      userGstin: payload.fromGstin,
      ...rest,
      transType: transactionType,
      actualFromStateCode: actFromStateCode,
      actualToStateCode: actToStateCode,
      OthValue: otherValue,
      TotNonAdvolVal: cessNonAdvolValue,
      transDistance: Number(payload.transDistance) || 0,
    }],
  };
}

function validate(bill, s) {
  const errs = [];
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(s.gstin || '')) errs.push('Company GSTIN is missing or invalid (Settings)');
  if (!/^\d{6}$/.test(s.pincode || '')) errs.push('Company PIN code missing (Settings)');
  if (bill.status !== 'final') errs.push('Only final bills can have an e-way bill');
  if (!/^\d{6}$/.test(String(bill.ship_pincode || bill.party_pincode || ''))) errs.push('Party / ship-to PIN code is required');
  if (!bill.party_state_code) errs.push('Party state code is required');
  if (!bill.vehicle_no && !bill.transporter_id) errs.push('Vehicle number or transporter ID is required');
  for (const i of bill.items) if (!i.hsn) errs.push(`HSN code missing for "${i.description}" — add it in Products, then re-save the bill`);
  return errs;
}

async function callGsp(env, payload) {
  // ---- TEMPLATE: adapt to your GSP's API (auth + URL + response shape) ----
  const res = await fetch(`${env.EWB_API_BASE}/ewayapi/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'client_id': env.EWB_CLIENT_ID,
      'client_secret': env.EWB_CLIENT_SECRET,
      'username': env.EWB_USERNAME,
      'password': env.EWB_PASSWORD,
      'gstin': env.EWB_GSTIN,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !(data.ewayBillNo || data?.data?.ewayBillNo)) {
    throw new HttpError(502, `E-way bill provider error: ${data.message || data.error || res.status}`);
  }
  const d = data.data || data;
  return { eway_bill_no: String(d.ewayBillNo), eway_bill_date: d.ewayBillDate || null, eway_valid_upto: d.validUpto || null };
}

export async function generateEwayBill(env, id) {
  const bill = await getBill(env, id);
  if (bill.eway_status === 'generated') throw new HttpError(409, `E-way bill ${bill.eway_bill_no} already generated`);
  const s = await getSettings(env);
  const errors = validate(bill, s);
  if (errors.length) return json({ ok: false, errors }, 422);
  const payload = buildEwbPayload(bill, s);

  if (env.EWB_PROVIDER && env.EWB_PROVIDER !== 'none' && env.EWB_API_BASE) {
    const r = await callGsp(env, payload);
    await env.DB.prepare(`UPDATE bills SET eway_bill_no=?, eway_bill_date=?, eway_valid_upto=?, eway_status='generated',
      updated_at=datetime('now') WHERE id=?`).bind(r.eway_bill_no, r.eway_bill_date, r.eway_valid_upto, id).run();
    return json({ ok: true, mode: 'api', ...r, bill: await getBill(env, id) });
  }

  await env.DB.prepare(`UPDATE bills SET eway_status='json_exported', updated_at=datetime('now') WHERE id=? AND eway_status='none'`).bind(id).run();
  return json({ ok: true, mode: 'json', filename: `EWB-${bill.bill_no.replace(/\//g, '-')}.json`,
    portal: 'https://ewaybillgst.gov.in', json: toBulkFile(payload) });
}

// Save an EWB number generated on the portal manually.
export async function saveEwayBill(env, req, id) {
  const b = await body(req);
  if (!/^\d{12}$/.test(String(b.eway_bill_no || ''))) throw new HttpError(400, 'E-way bill number must be 12 digits');
  const bill = await getBill(env, id);
  if (bill.status === 'cancelled') throw new HttpError(409, 'Bill is cancelled; cannot attach an e-way bill');
  await env.DB.prepare(`UPDATE bills SET eway_bill_no=?, eway_bill_date=?, eway_valid_upto=?, eway_status='generated',
    updated_at=datetime('now') WHERE id=?`).bind(b.eway_bill_no, b.eway_bill_date || null, b.eway_valid_upto || null, id).run();
  return json(await getBill(env, id));
}

export async function eWayJson(env, id) {
  const bill = await getBill(env, id);
  return json(toBulkFile(buildEwbPayload(bill, await getSettings(env))));
}
