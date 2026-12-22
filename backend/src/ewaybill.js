// E-way bill: eligibility check, NIC payload, and the connection modes set in Settings → E-way bill connection.
//
// Modes (ewb_config.mode)
//  - off (default): POST /api/bills/:id/eway-bill returns the NIC bulk-upload JSON. Upload it on
//    https://ewaybillgst.gov.in (e-Waybill > Generate Bulk), then save the EWB number on the bill.
//  - sandbox: calls the provider's TEST system with the sandbox credentials. The test EWB number is only
//    shown, never saved on the bill (it is not a real e-way bill).
//  - production: calls the provider's LIVE system and saves the real EWB number on the bill.
//
// IMPORTANT: every GSP (Masters India, ClearTax, IRIS, Vayana, Cygnet ...) has its own login flow, URL and
// response shape. `callGsp()` is a template until a provider is chosen: adapt it to that provider's
// documentation and prove it on their sandbox before switching to production.
// Credentials are entered by the admin in Settings; passwords/secrets are stored encrypted and never returned.
import { HttpError, json, body, r2, isValidGstin, encryptSecret, decryptSecret, istToday } from './util.js';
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

// ---------- eligibility check ----------
// Every problem says what is missing and where to fix it. `errors` stop the e-way bill; `warnings` don't.
const GST_RATES = new Set([0, 0.1, 0.25, 1, 1.5, 3, 5, 6, 7.5, 12, 18, 28, 40]);
const MODE_NAMES = { 1: 'Road', 2: 'Rail', 3: 'Air', 4: 'Ship' };
const PIN = v => /^[1-9]\d{5}$/.test(String(v || '').trim());
const VEHICLE = v => /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/.test(v) || /^TR\d{2}[A-Z0-9]{6,10}$/.test(v) || /^(DF|BP|NP|TMP)[A-Z0-9]{4,15}$/.test(v);

export function checkEligibility(bill, s) {
  const errors = [], warnings = [];
  const err = (section, message, fix) => errors.push({ section, message, fix });
  const warn = (section, message, fix) => warnings.push({ section, message, fix });

  // Bill
  if (bill.status === 'cancelled') err('Bill', 'This bill is cancelled. An e-way bill cannot be made for a cancelled bill.', 'bill');
  else if (bill.status !== 'final') err('Bill', 'This bill is a draft. Save it as final first.', 'bill');
  if (bill.eway_status === 'generated') err('Bill', `E-way bill ${bill.eway_bill_no} is already generated for this bill.`, null);
  if (bill.bill_date > istToday()) err('Bill', 'The bill date is in the future. The portal does not accept future dates.', 'bill');
  if (!/^[A-Za-z0-9/-]{1,16}$/.test(bill.bill_no || '')) err('Bill', `Invoice number "${bill.bill_no}" is longer than 16 characters or has characters the portal does not accept (only letters, digits, / and -).`, 'settings');
  // Amount rule: an e-way bill is only offered from Settings → "E-way bill needed from" (default ₹50,000).
  const minAmount = ewbMinAmount(s);
  const belowThreshold = Number(bill.total) < minAmount;
  if (!(Number(bill.total) > 0)) err('Bill', 'The bill total is zero.', 'bill');
  else if (belowThreshold) err('Bill', `Bill amount ${inr(bill.total)} is below ${inr(minAmount)}, so no e-way bill is needed for this invoice.`, null);

  // Company (Settings)
  const gst = String(s.gstin || '').toUpperCase().trim();
  if (!gst || gst.startsWith('[')) err('Company', 'Company GSTIN is missing.', 'settings');
  else if (!isValidGstin(gst)) err('Company', `Company GSTIN "${gst}" is not valid (wrong format or check digit).`, 'settings');
  if (!String(s.company_name || '').trim()) err('Company', 'Company name is missing.', 'settings');
  if (!String(s.address || '').trim()) err('Company', 'Company address is missing.', 'settings');
  if (!String(s.city || '').trim()) err('Company', 'Company city (place of dispatch) is missing.', 'settings');
  if (!PIN(s.pincode)) err('Company', 'Company PIN code is missing or not 6 digits.', 'settings');
  if (!s.state_code) err('Company', 'Company state is missing.', 'settings');
  else if (isValidGstin(gst) && gst.slice(0, 2) !== String(s.state_code).padStart(2, '0')) err('Company', `Company state code ${s.state_code} does not match the GSTIN (${gst.slice(0, 2)}).`, 'settings');

  // Customer
  const pg = String(bill.party_gstin || '').toUpperCase().trim();
  if (!String(bill.party_name || '').trim()) err('Customer', 'Customer name is missing.', 'bill');
  if (!pg) warn('Customer', 'Customer GSTIN is empty, so the e-way bill will treat them as unregistered (URP). If they have a GSTIN, add it to the bill or customer first.', 'customer');
  else if (pg !== 'URP' && !isValidGstin(pg)) err('Customer', `Customer GSTIN "${pg}" is not valid (wrong format or check digit).`, 'customer');
  else if (pg !== 'URP' && bill.party_state_code && pg.slice(0, 2) !== String(bill.party_state_code).padStart(2, '0')) err('Customer', `Customer state code ${bill.party_state_code} does not match their GSTIN (${pg.slice(0, 2)}).`, 'customer');
  if (!bill.party_state_code) err('Customer', 'Customer state is missing.', 'customer');
  if (!PIN(bill.party_pincode) && !PIN(bill.ship_pincode)) err('Customer', 'Customer PIN code is missing or not 6 digits.', 'customer');
  if (!String(bill.party_city || bill.party_address || '').trim()) err('Customer', 'Customer city / address is missing.', 'customer');
  if (bill.ship_to && String(bill.ship_to).trim()) {
    if (!PIN(bill.ship_pincode)) err('Delivery', 'A ship-to address is given but its PIN code is missing or not 6 digits.', 'bill');
    if (!bill.ship_state_code) err('Delivery', 'A ship-to address is given but its state is missing.', 'bill');
  }

  // Items
  const items = bill.items || [];
  if (!items.length) err('Items', 'The bill has no items.', 'bill');
  items.forEach((it, i) => {
    const name = `Item ${i + 1} "${it.description || ''}"`;
    const hsn = String(it.hsn || '').replace(/\s/g, '');
    if (!hsn) err('Items', `${name}: HSN code is missing. Pick the item from Products (with its HSN) or add the HSN to the product.`, 'product');
    else if (!/^\d{4}(\d{2}){0,2}$/.test(hsn)) err('Items', `${name}: HSN "${hsn}" must be 4, 6 or 8 digits.`, 'product');
    else if (hsn.startsWith('99')) err('Items', `${name}: HSN ${hsn} is a service code. E-way bills are only for goods.`, 'product');
    if (!(Number(it.qty) > 0)) err('Items', `${name}: quantity must be more than 0.`, 'bill');
    if (!(Number(it.amount) > 0)) err('Items', `${name}: amount must be more than 0.`, 'bill');
    if (!GST_RATES.has(Number(it.gst_rate) || 0)) err('Items', `${name}: GST rate ${it.gst_rate}% is not a valid GST rate.`, 'product');
    if (!UNIT_MAP[String(it.unit || '').toUpperCase()]) warn('Items', `${name}: unit "${it.unit}" will be sent as OTH (others).`, null);
  });

  // Transport (Part B)
  const mode = String(bill.transport_mode || '1');
  const vno = String(bill.vehicle_no || '').toUpperCase().replace(/\s+/g, '');
  const tid = String(bill.transporter_id || '').toUpperCase().trim();
  if (!MODE_NAMES[mode]) err('Transport', 'Transport mode must be Road, Rail, Air or Ship.', 'bill');
  if (tid && !isValidGstin(tid) && !/^\d{2}[A-Z0-9]{13}$/.test(tid)) err('Transport', `Transporter ID "${tid}" must be the transporter's 15-character GSTIN or TRANSIN.`, 'bill');
  if (mode === '1') {
    if (vno && !VEHICLE(vno)) err('Transport', `Vehicle number "${vno}" does not look valid (e.g. GJ09AB1234).`, 'bill');
    if (!vno && !tid) err('Transport', 'Vehicle number is missing. Add the vehicle number, or the transporter ID if the transporter will add the vehicle later.', 'bill');
    else if (!vno) warn('Transport', 'No vehicle number: only Part A will be made. The transporter must add the vehicle (Part B) before the goods move.', 'bill');
  } else if (MODE_NAMES[mode]) {
    if (!String(bill.lr_no || '').trim()) err('Transport', `${MODE_NAMES[mode]} transport needs the transport document number (RR / airway bill / bill of lading).`, 'bill');
    if (!bill.lr_date) err('Transport', `${MODE_NAMES[mode]} transport needs the transport document date.`, 'bill');
  }
  const km = Number(bill.distance_km) || 0;
  if (km < 0 || km > 4000) err('Transport', `Distance ${km} km is not allowed (0 to 4000 km).`, 'bill');
  else if (km === 0) warn('Transport', 'Distance is 0 km: the portal will calculate it from the two PIN codes.', 'bill');

  return { eligible: errors.length === 0, errors, warnings, below_threshold: belowThreshold, min_amount: minAmount };
}

export const ewbMinAmount = s => {
  const n = Number(String(s.ewb_min_amount ?? '').replace(/[,\s₹]/g, ''));
  return Number.isFinite(n) && n >= 0 && String(s.ewb_min_amount ?? '').trim() !== '' ? n : 50000;
};
const inr = n => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

// ---------- connection settings (admin) ----------
const ENVS = ['sandbox', 'production'];
const PLAIN = ['provider', 'api_base', 'client_id', 'username', 'gstin'];
const SECRET = ['client_secret', 'password'];
const PURPOSE = 'ewb-config';

async function readConfig(env) {
  const { results } = await env.DB.prepare('SELECT key, value FROM ewb_config').all();
  return Object.fromEntries(results.map(r => [r.key, r.value]));
}

// What the Settings screen sees: plain values, and only "saved: yes/no" for secrets.
export async function getEwbConfig(env) {
  const [c, s] = await Promise.all([readConfig(env), getSettings(env)]);
  const out = { mode: ['off', 'sandbox', 'production'].includes(c.mode) ? c.mode : 'off', company_gstin: s.gstin || '' };
  for (const e of ENVS) {
    out[e] = Object.fromEntries(PLAIN.map(k => [k, c[`${e}.${k}`] || '']));
    for (const k of SECRET) out[e][`has_${k}`] = !!c[`${e}.${k}`];
  }
  return out;
}

// Body: { mode?, sandbox?: {...}, production?: {...} }. Secret fields: a non-empty string replaces the saved
// value, "" clears it, absent/null keeps it.
export async function saveEwbConfig(env, req) {
  const b = await body(req);
  if (!env.JWT_SECRET) throw new HttpError(500, 'Server is missing JWT_SECRET');
  const sets = [], dels = [];
  if (b.mode !== undefined) {
    if (!['off', 'sandbox', 'production'].includes(b.mode)) throw new HttpError(400, 'Mode must be off, sandbox or production');
    sets.push(['mode', b.mode]);
  }
  for (const e of ENVS) {
    const v = b[e];
    if (!v || typeof v !== 'object') continue;
    for (const k of PLAIN) if (v[k] !== undefined && v[k] !== null) {
      let val = String(v[k]).trim().slice(0, 300);
      if (k === 'gstin') { val = val.toUpperCase(); if (val && !isValidGstin(val)) throw new HttpError(400, `${e === 'sandbox' ? 'Sandbox' : 'Production'} GSTIN is not valid`); }
      if (k === 'api_base' && val && !/^https:\/\/[^\s]+$/.test(val)) throw new HttpError(400, 'API address must start with https://');
      sets.push([`${e}.${k}`, val.replace(/\/+$/, '')]);
    }
    for (const k of SECRET) if (v[k] !== undefined && v[k] !== null) {
      if (v[k] === '') dels.push(`${e}.${k}`);
      else sets.push([`${e}.${k}`, await encryptSecret(String(v[k]).slice(0, 500), env.JWT_SECRET, PURPOSE)]);
    }
  }
  const after = { ...(await readConfig(env)), ...Object.fromEntries(sets) };
  for (const k of dels) delete after[k];
  if (b.mode && b.mode !== 'off') {
    const msg = missingMessage(after, b.mode, (await getSettings(env)).gstin);
    if (msg) throw new HttpError(400, `Cannot switch to ${b.mode === 'production' ? 'Production' : 'Sandbox'}: ${msg}`);
  }
  const stmts = [
    ...sets.map(([k, v]) => env.DB.prepare(`INSERT INTO ewb_config (key, value, updated_at) VALUES (?, ?, datetime('now'))
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`).bind(k, v)),
    ...dels.map(k => env.DB.prepare('DELETE FROM ewb_config WHERE key = ?').bind(k)),
  ];
  if (stmts.length) await env.DB.batch(stmts);
  return json(await getEwbConfig(env));
}

// The user types only the e-way API username + password. Provider details (API address, client ID/secret) are set
// once by whoever holds the provider (GSP) account. GSTIN defaults to Settings → Company profile.
const LOGIN = { username: 'E-way API username', password: 'E-way API password' };
const PROVIDER = { api_base: 'API address', client_id: 'client ID', client_secret: 'client secret' };
function missingMessage(c, mode, companyGstin) {
  const login = Object.keys(LOGIN).filter(k => !c[`${mode}.${k}`]).map(k => LOGIN[k]);
  const prov = Object.keys(PROVIDER).filter(k => !c[`${mode}.${k}`]).map(k => PROVIDER[k]);
  const parts = [];
  if (login.length) parts.push(`enter the ${login.join(' and ')}`);
  if (prov.length) parts.push(`complete "Provider details" (${prov.join(', ')}), given by your e-way bill provider`);
  if (!c[`${mode}.gstin`] && !companyGstin) parts.push('add the GSTIN in Company profile');
  return parts.join('; ');
}

async function credentials(env, mode) {
  const [c, s] = await Promise.all([readConfig(env), getSettings(env)]);
  const msg = missingMessage(c, mode, s.gstin);
  if (msg) throw new HttpError(400, `E-way bill ${mode} connection is not complete: ${msg} (Settings → E-way bill connection).`);
  const out = Object.fromEntries(PLAIN.map(k => [k, c[`${mode}.${k}`]]));
  out.gstin = out.gstin || s.gstin;
  try {
    for (const k of SECRET) out[k] = await decryptSecret(c[`${mode}.${k}`], env.JWT_SECRET, PURPOSE);
  } catch {
    throw new HttpError(400, 'The saved e-way bill password / secret can no longer be read (the server key changed). Enter them again in Settings.');
  }
  return out;
}

// Quick check from Settings: are the details complete, and does the provider's address answer?
export async function testEwbConnection(env, req) {
  const b = await body(req).catch(() => ({}));
  const mode = ENVS.includes(b.mode) ? b.mode : 'sandbox';
  let cr;
  try { cr = await credentials(env, mode); } catch (e) { return json({ ok: false, mode, complete: false, message: `Not ready: ${e.message}` }); }
  let reachable = false, status = 0;
  try {
    const res = await fetch(cr.api_base, { method: 'GET', signal: AbortSignal.timeout(8000) });
    status = res.status; reachable = true;
  } catch { /* unreachable */ }
  return json({ ok: reachable, mode, complete: true, reachable, http_status: status,
    message: reachable
      ? `All ${mode} details are filled in and the provider's address answers (HTTP ${status}). The login itself is checked when you create the first e-way bill.`
      : `All ${mode} details are filled in, but ${cr.api_base} did not answer. Check the API address.` });
}

async function callGsp(cr, payload) {
  // ---- TEMPLATE: adapt to the chosen GSP's API (login + URL + response shape) ----
  let res;
  try {
    res = await fetch(`${cr.api_base}/ewayapi/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'client_id': cr.client_id,
      'client_secret': cr.client_secret,
      'username': cr.username,
      'password': cr.password,
      'gstin': cr.gstin,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(25000),
    });
  } catch (e) {
    const why = e?.name === 'TimeoutError' ? 'did not answer within 25 seconds' : 'could not be reached';
    throw new HttpError(502, `The e-way bill provider (${cr.provider || cr.api_base}) ${why}. Nothing was created. Check the API address in Settings → E-way bill connection, or try again.`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !(data.ewayBillNo || data?.data?.ewayBillNo)) {
    throw new HttpError(502, `E-way bill provider error: ${data.message || data.error || res.status}`);
  }
  const d = data.data || data;
  return { eway_bill_no: String(d.ewayBillNo), eway_bill_date: d.ewayBillDate || null, eway_valid_upto: d.validUpto || null };
}

// What will be filed, in plain words (shown above the Create button, like the e-waybill tab in Odoo).
const STATE_NAMES = { 1: 'Jammu & Kashmir', 2: 'Himachal Pradesh', 3: 'Punjab', 4: 'Chandigarh', 5: 'Uttarakhand', 6: 'Haryana', 7: 'Delhi',
  8: 'Rajasthan', 9: 'Uttar Pradesh', 10: 'Bihar', 11: 'Sikkim', 12: 'Arunachal Pradesh', 13: 'Nagaland', 14: 'Manipur', 15: 'Mizoram',
  16: 'Tripura', 17: 'Meghalaya', 18: 'Assam', 19: 'West Bengal', 20: 'Jharkhand', 21: 'Odisha', 22: 'Chhattisgarh', 23: 'Madhya Pradesh',
  24: 'Gujarat', 26: 'Dadra & Nagar Haveli and Daman & Diu', 27: 'Maharashtra', 29: 'Karnataka', 30: 'Goa', 31: 'Lakshadweep', 32: 'Kerala',
  33: 'Tamil Nadu', 34: 'Puducherry', 35: 'Andaman & Nicobar Islands', 36: 'Telangana', 37: 'Andhra Pradesh', 38: 'Ladakh', 97: 'Other Territory' };
const st = code => (code ? `${STATE_NAMES[Number(code)] || 'State'} (${String(code).padStart(2, '0')})` : '');
export function ewbPreview(bill, s) {
  const p = buildEwbPayload(bill, s);
  return {
    document: { supply_type: 'Outward', sub_type: 'Supply', document_type: 'Tax Invoice', document_no: p.docNo, document_date: p.docDate,
      transaction_type: 'Regular' },
    from: { gstin: p.fromGstin, name: p.fromTrdName, place: p.fromPlace, pincode: p.fromPincode || '', state: st(p.fromStateCode) },
    to: { gstin: p.toGstin, name: p.toTrdName, place: p.toPlace, pincode: p.toPincode || '', state: st(p.toStateCode),
      ship_to: bill.ship_to ? String(bill.ship_to).split('\n')[0] : '', ship_state: bill.ship_to ? st(p.actToStateCode) : '' },
    values: { taxable: p.totalValue, cgst: p.cgstValue, sgst: p.sgstValue, igst: p.igstValue, other: p.otherValue, total: p.totInvValue },
    items: p.itemList.map(i => ({ hsn: i.hsnCode || '', name: i.productName, qty: i.quantity, unit: i.qtyUnit, taxable: i.taxableAmount,
      rate: i.igstRate || (i.cgstRate + i.sgstRate) })),
    transport: { mode: MODE_NAMES[p.transMode] || '', distance_km: Number(p.transDistance) || 0, transporter_name: p.transporterName,
      transporter_id: p.transporterId, vehicle_no: p.vehicleNo, vehicle_type: p.vehicleNo ? 'Regular' : '',
      doc_no: p.transDocNo, doc_date: p.transDocDate, part_b: p.transMode === '1' ? !!p.vehicleNo : !!p.transDocNo },
  };
}

export async function checkEway(env, id) {
  const [bill, s, c] = await Promise.all([getBill(env, id), getSettings(env), readConfig(env)]);
  return json({ ...checkEligibility(bill, s), mode: ['sandbox', 'production'].includes(c.mode) ? c.mode : 'off', preview: ewbPreview(bill, s) });
}

export async function generateEwayBill(env, id) {
  const [bill, s, c] = await Promise.all([getBill(env, id), getSettings(env), readConfig(env)]);
  const check = checkEligibility(bill, s);
  // `errors` stays a list of strings for older app versions; `issues` has section + where to fix.
  if (!check.eligible) return json({ ok: false, eligible: false, below_threshold: check.below_threshold, min_amount: check.min_amount,
    errors: check.errors.map(e => `${e.section}: ${e.message}`), issues: check.errors, warnings: check.warnings }, 422);
  const payload = buildEwbPayload(bill, s);
  const mode = ['sandbox', 'production'].includes(c.mode) ? c.mode : 'off';

  if (mode === 'sandbox') {
    const r = await callGsp(await credentials(env, 'sandbox'), payload);
    // A sandbox number is not a real e-way bill: show it, never save it on the bill.
    return json({ ok: true, mode: 'sandbox', ...r, warnings: check.warnings, note: 'TEST e-way bill from the sandbox. It is not real and was not saved on the bill.' });
  }
  if (mode === 'production') {
    const r = await callGsp(await credentials(env, 'production'), payload);
    await env.DB.prepare(`UPDATE bills SET eway_bill_no=?, eway_bill_date=?, eway_valid_upto=?, eway_status='generated',
      updated_at=datetime('now') WHERE id=?`).bind(r.eway_bill_no, r.eway_bill_date, r.eway_valid_upto, id).run();
    return json({ ok: true, mode: 'api', ...r, warnings: check.warnings, bill: await getBill(env, id) });
  }

  await env.DB.prepare(`UPDATE bills SET eway_status='json_exported', updated_at=datetime('now') WHERE id=? AND eway_status='none'`).bind(id).run();
  return json({ ok: true, mode: 'json', warnings: check.warnings, filename: `EWB-${bill.bill_no.replace(/\//g, '-')}.json`,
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

// Validity is stored as the portal gives it (DD/MM/YYYY hh:mm …) or as YYYY-MM-DD from manual entry.
const isoDay = v => { const t = String(v || ''); const m = t.match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : /^\d{4}-\d{2}-\d{2}/.test(t) ? t.slice(0, 10) : ''; };

// ---------- E-way bills menu: every final invoice with its e-way bill status ----------
// filter: all | generated | pending (needed, not made) | exported (JSON made, number not saved) | not_needed (below amount)
export async function listEwayBills(env, url) {
  const s = await getSettings(env);
  const min = ewbMinAmount(s);
  const filter = url.searchParams.get('filter') || 'all';
  const q = (url.searchParams.get('q') || '').trim();
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 50, 1), 200);
  const page = Math.max(Number(url.searchParams.get('page')) || 1, 1);
  const base = ["(status = 'final' OR (status = 'cancelled' AND eway_status = 'generated'))"];
  const args = [];
  if (q) { base.push('(bill_no LIKE ? OR party_name LIKE ? OR party_name_gu LIKE ? OR eway_bill_no LIKE ? OR vehicle_no LIKE ?)'); for (let i = 0; i < 5; i++) args.push(`%${q}%`); }
  const F = {
    generated: "eway_status = 'generated'",
    exported: "eway_status = 'json_exported'",
    pending: "status = 'final' AND COALESCE(eway_status, 'none') NOT IN ('generated', 'json_exported') AND total >= ?",
    not_needed: "COALESCE(eway_status, 'none') <> 'generated' AND total < ?",
  };
  const where = [...base];
  const wargs = [...args];
  if (F[filter]) { where.push(F[filter]); if (filter === 'pending' || filter === 'not_needed') wargs.push(min); }
  const W = `WHERE ${where.join(' AND ')}`;
  const BW = `WHERE ${base.join(' AND ')}`;
  const [rows, count, sum] = await env.DB.batch([
    env.DB.prepare(`SELECT id, bill_no, bill_date, party_name, party_name_gu, party_gstin, total, status, vehicle_no,
        eway_status, eway_bill_no, eway_bill_date, eway_valid_upto FROM bills ${W}
        ORDER BY bill_date DESC, id DESC LIMIT ? OFFSET ?`).bind(...wargs, limit, (page - 1) * limit),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM bills ${W}`).bind(...wargs),
    env.DB.prepare(`SELECT COUNT(*) AS all_n,
        SUM(eway_status = 'generated') AS generated,
        SUM(eway_status = 'json_exported') AS exported,
        SUM(status = 'final' AND COALESCE(eway_status, 'none') NOT IN ('generated', 'json_exported') AND total >= ?) AS pending,
        SUM(COALESCE(eway_status, 'none') <> 'generated' AND total < ?) AS not_needed
        FROM bills ${BW}`).bind(min, min, ...args),
  ]);
  const today = istToday();
  const items = (rows.results || []).map(b => {
    const upto = isoDay(b.eway_valid_upto);
    const state = b.eway_status === 'generated' ? (upto && upto < today ? 'expired' : 'generated')
      : b.eway_status === 'json_exported' ? 'exported' : Number(b.total) >= min && b.status === 'final' ? 'pending' : 'not_needed';
    return { ...b, ewb_state: state };
  });
  const c = sum.results?.[0] || {};
  const n = Number(count.results?.[0]?.n || 0);
  return json({ items, page, limit, count: n, pages: Math.max(1, Math.ceil(n / limit)), min_amount: min,
    summary: { all: Number(c.all_n || 0), generated: Number(c.generated || 0), exported: Number(c.exported || 0), pending: Number(c.pending || 0), not_needed: Number(c.not_needed || 0) } });
}
