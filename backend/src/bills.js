// Bills: calculation, CRUD, filtered listing with totals, CSV export, dashboard.
import { HttpError, json, body, required, r2, financialYear, csvEscape, istToday } from './util.js';
import { ensureBilingual } from './translit.js';

// Settings change rarely: keep them in memory for a minute (cleared on save) instead of a DB call on every request.
let settingsCache = null;
export async function getSettings(env, { fresh = false } = {}) {
  if (!fresh && settingsCache && Date.now() - settingsCache.at < 60_000) return { ...settingsCache.value };
  const { results } = await env.DB.prepare('SELECT key, value FROM settings').all();
  const value = Object.fromEntries(results.map(r => [r.key, r.value]));
  settingsCache = { at: Date.now(), value };
  return { ...value };
}
export const setSettingsCache = value => { settingsCache = value ? { at: Date.now(), value } : null; };

// Pure calculation used for every create/update. The client may show a preview,
// but the server is the source of truth for all amounts.
export function calculate(input, companyStateCode) {
  const items = (input.items || []).map((it, i) => {
    const qty = Number(it.qty) || 0;
    const rate = Number(it.rate) || 0;
    return {
      line_no: i + 1,
      product_id: it.product_id || null,
      description: String(it.description || '').trim(),
      description_gu: String(it.description_gu || '').trim() || null,
      hsn: it.hsn || '',
      bags: Number(it.bags) || 0,
      qty, unit: it.unit || 'KGS', rate,
      amount: r2(qty * rate),
      gst_rate: Number(it.gst_rate) || 0,
    };
  }).filter(it => it.description && it.qty > 0);
  if (!items.length) throw new HttpError(400, 'At least one item with description and quantity is required');

  const subtotal = r2(items.reduce((s, it) => s + it.amount, 0));
  const discount = r2(Number(input.discount) || 0);
  const freight = r2(Number(input.freight) || 0);
  if (discount > subtotal) throw new HttpError(400, 'Discount cannot exceed subtotal');
  const taxable_value = r2(subtotal - discount + freight);

  const pos = String(input.ship_state_code || input.party_state_code || companyStateCode || '').trim();
  const is_igst = pos && companyStateCode && pos !== String(companyStateCode) ? 1 : 0;

  // Discount and freight are spread across lines in proportion to line value.
  let tax = 0;
  for (const it of items) {
    const share = subtotal ? it.amount / subtotal : 0;
    const lineTaxable = it.amount - discount * share + freight * share;
    tax += lineTaxable * it.gst_rate / 100;
  }
  tax = r2(tax);
  let cgst = is_igst ? 0 : r2(tax / 2);
  let sgst = is_igst ? 0 : r2(tax - cgst);
  let igst = is_igst ? tax : 0;
  // Manual override: staff may type the tax amounts; the auto values above are only the suggestion.
  const tax_manual = input.tax_manual ? 1 : 0;
  if (tax_manual) {
    const amt = v => { const n = r2(Number(v) || 0); if (n < 0) throw new HttpError(400, 'Tax amounts cannot be negative'); return n; };
    cgst = amt(input.cgst); sgst = amt(input.sgst); igst = amt(input.igst);
  }
  const gross = r2(taxable_value + cgst + sgst + igst);
  const total = Math.round(gross);
  return { items, subtotal, discount, freight, taxable_value, is_igst: tax_manual ? (igst > 0 && !cgst && !sgst ? 1 : is_igst) : is_igst,
    tax_manual, cgst, sgst, igst, round_off: r2(total - gross), total };
}

// Invoice numbers are at most 16 characters (the GST e-way bill / e-invoice limit for a document number) and
// use only letters, digits, "/" and "-". SCW/2026-27/0098 is exactly 16. A prefix of 4-5 characters
// switches to the short year (SCWT/26-27/0098); longer prefixes are refused in Settings.
export const INVOICE_NO_MAX = 16;
export const isValidInvoiceNo = v => new RegExp(`^[A-Za-z0-9/-]{1,${INVOICE_NO_MAX}}$`).test(String(v || ''));
export function billPrefixFor(settings, billDate) {
  const p = String(settings.bill_prefix || 'SCW').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 5) || 'SCW';
  const fy = financialYear(billDate);                           // 2026-27
  const long = `${p}/${fy}/`;
  return long.length + 4 <= INVOICE_NO_MAX ? long : `${p}/${fy.slice(2)}/`;   // 26-27
}

async function nextBillNo(env, settings, billDate) {
  const prefix = billPrefixFor(settings, billDate);
  const row = await env.DB.prepare(
    `SELECT MAX(CAST(SUBSTR(bill_no, ?) AS INTEGER)) AS n FROM bills WHERE bill_no LIKE ?`
  ).bind(prefix.length + 1, prefix + '%').first();
  // Settings → bill_start_no lets numbering continue from the paper bill book, only in the financial year it was
  // set for (bill_start_fy); the next year starts again at 0001. Numbers already used are never reused.
  const start = settings.bill_start_fy === financialYear(billDate) ? parseInt(settings.bill_start_no, 10) : 0;
  const next = Math.max((row?.n || 0) + 1, start > 0 ? start : 1);
  const no = prefix + String(next).padStart(4, '0');
  if (no.length > INVOICE_NO_MAX) throw new HttpError(409, `Invoice number ${no} would be longer than ${INVOICE_NO_MAX} characters. Use a shorter bill number prefix in Settings.`);
  return no;
}

const BILL_FIELDS = ['bill_date', 'party_id', 'party_name', 'party_name_gu', 'party_gstin', 'party_address', 'party_city', 'party_state',
  'party_state_code', 'party_pincode', 'party_phone', 'ship_to', 'ship_pincode', 'ship_state_code', 'vehicle_no',
  'transporter_name', 'transporter_id', 'transport_mode', 'distance_km', 'lr_no', 'lr_date', 'notes', 'status', 'payment_status'];

function pickBill(b) {
  const out = {};
  for (const f of BILL_FIELDS) if (b[f] !== undefined) out[f] = b[f] === '' ? null : b[f];
  if (out.vehicle_no) out.vehicle_no = String(out.vehicle_no).toUpperCase().replace(/\s+/g, '');
  if (out.party_gstin) out.party_gstin = String(out.party_gstin).toUpperCase().trim();
  return out;
}

async function fillPartyFromMaster(env, b) {
  if (!b.party_id) return b;
  const p = await env.DB.prepare('SELECT * FROM parties WHERE id = ?').bind(b.party_id).first();
  if (!p) throw new HttpError(400, 'Party not found');
  // A field sent by the form (even blank) wins; only fields not sent at all come from the customer master.
  const pick = (k, m) => (b[k] !== undefined ? b[k] : p[m]);
  return {
    ...b,
    party_name: b.party_name || p.name, party_name_gu: b.party_name_gu || p.name_gu,
    party_gstin: pick('party_gstin', 'gstin'), party_address: pick('party_address', 'address'), party_city: pick('party_city', 'city'),
    party_state: pick('party_state', 'state'), party_state_code: pick('party_state_code', 'state_code'),
    party_pincode: pick('party_pincode', 'pincode'), party_phone: pick('party_phone', 'phone'),
  };
}


// Items may come without HSN / GST (the bill form doesn't show them): take them from the product master.
async function enrichItems(env, items) {
  items = items || [];
  const ids = [...new Set(items.map(i => i.product_id).filter(Boolean))];
  if (!ids.length) return Promise.all(items.map(i => ensureBilingual(env, { ...i }, 'description', 'description_gu', 'product')));
  const { results } = await env.DB.prepare(`SELECT id, name, name_gu, hsn, gst_rate, unit FROM products WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all();
  const byId = Object.fromEntries(results.map(p => [p.id, p]));
  return Promise.all(items.map(async i => {
    const p = byId[i.product_id];
    if (!p) return ensureBilingual(env, { ...i }, 'description', 'description_gu', 'product');
    const sameAsProduct = !i.description || i.description === p.name || i.description === p.name_gu;
    return { ...i, description: sameAsProduct ? p.name : i.description,
      description_gu: i.description_gu || (sameAsProduct ? p.name_gu : null), hsn: i.hsn || p.hsn || '', gst_rate: (i.gst_rate === undefined || i.gst_rate === null || i.gst_rate === '') ? p.gst_rate : i.gst_rate, unit: i.unit || p.unit };
  }));
}

// All item rows in ONE statement (any number of items, 2 parameters), so they can share a batch with the bill row.
// The bill is found by its unique bill_no, which also works for a bill inserted earlier in the same batch.
const ITEM_COLS = ['line_no', 'product_id', 'description', 'description_gu', 'hsn', 'bags', 'qty', 'unit', 'rate', 'amount', 'gst_rate'];
function itemStatements(env, billNo, items) {
  return [
    env.DB.prepare('DELETE FROM bill_items WHERE bill_id = (SELECT id FROM bills WHERE bill_no = ?)').bind(billNo),
    env.DB.prepare(`INSERT INTO bill_items (bill_id, ${ITEM_COLS.join(', ')})
      SELECT (SELECT id FROM bills WHERE bill_no = ?), ${ITEM_COLS.map(c => `json_extract(j.value, '$.${c}')`).join(', ')}
      FROM json_each(?) j`).bind(billNo, JSON.stringify(items.map(it => Object.fromEntries(ITEM_COLS.map(c => [c, it[c] ?? null]))))),
  ];
}

export async function getBill(env, id) {
  const [bill, items] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM bills WHERE id = ?').bind(id),
    env.DB.prepare('SELECT * FROM bill_items WHERE bill_id = ? ORDER BY line_no').bind(id),
  ]);
  if (!bill.results[0]) throw new HttpError(404, 'Bill not found');
  return { ...bill.results[0], items: items.results };
}

export async function createBill(env, req, user) {
  const input = await body(req);
  const manualNo = input.bill_no ? String(input.bill_no).trim().toUpperCase() : '';
  if (manualNo && !isValidInvoiceNo(manualNo)) throw new HttpError(400, `Invoice number must be at most ${INVOICE_NO_MAX} characters, using only letters, digits, / and -.`);
  // Independent reads run together: duplicate checks, product details, customer details, settings.
  const [existing, taken, items, b0, settings] = await Promise.all([
    // Idempotent "Send to Website" from the mobile app: same client_ref returns the existing bill.
    input.client_ref ? env.DB.prepare('SELECT id FROM bills WHERE client_ref = ?').bind(input.client_ref).first() : null,
    manualNo ? env.DB.prepare('SELECT id FROM bills WHERE bill_no = ?').bind(manualNo).first() : null,
    enrichItems(env, input.items),
    fillPartyFromMaster(env, pickBill(input)),
    getSettings(env),
  ]);
  if (existing) return json({ ...(await getBill(env, existing.id)), duplicate: true });
  if (taken) throw new HttpError(409, `Invoice number ${manualNo} is already used. Each invoice number must be unique.`);
  input.items = items;
  const b = b0;
  b.bill_date = b.bill_date || istToday();
  if (b.status === 'cancelled') b.status = 'final';           // cancelling is done with /cancel only
  await ensureBilingual(env, b, 'party_name', 'party_name_gu', 'name');
  required(b, ['party_name']);

  const calc = calculate({ ...input, ...b }, settings.state_code);
  const source = input.source === 'app' ? 'app' : 'web';

  for (let attempt = 0; attempt < 3; attempt++) {
    const bill_no = manualNo || await nextBillNo(env, settings, b.bill_date);
    const row = { ...b, bill_no, client_ref: input.client_ref || null, source, created_by: user.id,
      is_igst: calc.is_igst, tax_manual: calc.tax_manual, subtotal: calc.subtotal, discount: calc.discount, freight: calc.freight,
      taxable_value: calc.taxable_value, cgst: calc.cgst, sgst: calc.sgst, igst: calc.igst,
      round_off: calc.round_off, total: calc.total };
    const cols = Object.keys(row);
    try {
      // Bill row + all items in one batch (one round trip, run in order as a unit).
      const [ins] = await env.DB.batch([
        env.DB.prepare(`INSERT INTO bills (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')}) RETURNING id`).bind(...cols.map(c => row[c] ?? null)),
        ...itemStatements(env, bill_no, calc.items).slice(1),
      ]);
      return json(await getBill(env, ins.results[0].id), 201);
    } catch (e) {
      const msg = String(e.message);
      if (!msg.includes('UNIQUE')) throw e;
      if (msg.includes('client_ref')) {
        const ex = await env.DB.prepare('SELECT id FROM bills WHERE client_ref = ?').bind(input.client_ref).first();
        return json({ ...(await getBill(env, ex.id)), duplicate: true });
      }
      if (manualNo) throw new HttpError(409, `Invoice number ${manualNo} is already used. Each invoice number must be unique.`);
      if (attempt === 2) throw new HttpError(409, 'Could not get a free invoice number, please try again');
      // Someone else took this number at the same moment: take the next one.
    }
  }
}

export async function updateBill(env, req, id) {
  const input = await body(req);
  const [current, items, b0, settings] = await Promise.all([
    getBill(env, id),
    input.items ? enrichItems(env, input.items) : null,
    fillPartyFromMaster(env, pickBill(input)),
    getSettings(env),
  ]);
  if (current.status === 'cancelled') throw new HttpError(409, 'Cancelled bills cannot be edited');
  if (current.eway_status === 'generated') throw new HttpError(409, 'E-way bill already generated; cancel it before editing');
  const b = b0;
  // A final bill keeps its invoice number for good: it cannot go back to draft (and then be deleted),
  // and cancelling is only done with /cancel (which checks the e-way bill).
  if (b.status === 'cancelled' || (current.status === 'final' && b.status && b.status !== 'final')) delete b.status;
  if (items) input.items = items;
  if ('party_name' in b || 'party_name_gu' in b) await ensureBilingual(env, b, 'party_name', 'party_name_gu', 'name');
  const merged = { ...current, ...b, items: input.items || current.items,
    discount: input.discount ?? current.discount, freight: input.freight ?? current.freight,
    tax_manual: input.tax_manual ?? current.tax_manual,
    cgst: input.cgst ?? current.cgst, sgst: input.sgst ?? current.sgst, igst: input.igst ?? current.igst };
  const calc = calculate(merged, settings.state_code);
  const row = { ...b, is_igst: calc.is_igst, tax_manual: calc.tax_manual, subtotal: calc.subtotal, discount: calc.discount, freight: calc.freight,
    taxable_value: calc.taxable_value, cgst: calc.cgst, sgst: calc.sgst, igst: calc.igst,
    round_off: calc.round_off, total: calc.total, updated_at: new Date().toISOString().replace('T', ' ').slice(0, 19) };
  const cols = Object.keys(row);
  // Bill row + item rows replaced in one batch: never a bill with half its items.
  await env.DB.batch([
    env.DB.prepare(`UPDATE bills SET ${cols.map(c => `${c} = ?`).join(', ')} WHERE id = ?`).bind(...cols.map(c => row[c] ?? null), id),
    ...itemStatements(env, current.bill_no, calc.items),
  ]);
  return json(await getBill(env, id));
}

// Filters: q (bill no / party / vehicle / e-way no), from, to, party_id, status, payment_status,
// eway (yes|no), source (web|app), min, max, sort (date_desc|date_asc|total_desc|total_asc), page, limit
function buildFilter(url) {
  const p = url.searchParams;
  const where = [], args = [];
  if (p.get('q')) {
    where.push('(bill_no LIKE ? OR party_name LIKE ? OR party_name_gu LIKE ? OR vehicle_no LIKE ? OR eway_bill_no LIKE ? OR party_gstin LIKE ?)');
    const q = `%${p.get('q').trim()}%`; args.push(q, q, q, q, q, q);
  }
  if (p.get('from')) { where.push('bill_date >= ?'); args.push(p.get('from')); }
  if (p.get('to')) { where.push('bill_date <= ?'); args.push(p.get('to')); }
  if (p.get('party_id')) { where.push('party_id = ?'); args.push(Number(p.get('party_id'))); }
  if (p.get('status')) { where.push('status = ?'); args.push(p.get('status')); }
  if (p.get('payment_status')) { where.push('payment_status = ?'); args.push(p.get('payment_status')); }
  if (p.get('source')) { where.push('source = ?'); args.push(p.get('source')); }
  if (p.get('eway') === 'yes') where.push("eway_status = 'generated'");
  if (p.get('eway') === 'no') where.push("eway_status <> 'generated'");
  if (p.get('min')) { where.push('total >= ?'); args.push(Number(p.get('min'))); }
  if (p.get('max')) { where.push('total <= ?'); args.push(Number(p.get('max'))); }
  const sorts = { date_desc: 'bill_date DESC, id DESC', date_asc: 'bill_date ASC, id ASC',
    total_desc: 'total DESC', total_asc: 'total ASC' };
  return { sql: where.length ? 'WHERE ' + where.join(' AND ') : '', args, order: sorts[p.get('sort')] || sorts.date_desc };
}

export async function listBills(env, url) {
  const { sql, args, order } = buildFilter(url);
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 25, 1), 200);
  const page = Math.max(Number(url.searchParams.get('page')) || 1, 1);
  const summaryWhere = sql ? `${sql} AND status <> 'cancelled'` : "WHERE status <> 'cancelled'";
  const [rows, summary, count] = await Promise.all([
    env.DB.prepare(`SELECT id, bill_no, bill_date, party_name, party_name_gu, party_gstin, vehicle_no, taxable_value, cgst, sgst, igst,
        total, status, payment_status, eway_bill_no, eway_status, source, created_at
      FROM bills ${sql} ORDER BY ${order} LIMIT ? OFFSET ?`).bind(...args, limit, (page - 1) * limit).all(),
    env.DB.prepare(`SELECT COUNT(*) AS bills, COALESCE(SUM(taxable_value),0) AS taxable,
        COALESCE(SUM(cgst+sgst+igst),0) AS tax, COALESCE(SUM(total),0) AS total FROM bills ${summaryWhere}`).bind(...args).first(),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM bills ${sql}`).bind(...args).first(),
  ]);
  return json({ items: rows.results, page, limit, count: count.n, pages: Math.ceil(count.n / limit),
    summary: { bills: summary.bills, taxable: r2(summary.taxable), tax: r2(summary.tax), total: r2(summary.total) } });
}

export async function exportBills(env, url) {
  const { sql, args, order } = buildFilter(url);
  const withItems = url.searchParams.get('items') === '1';
  const { results } = withItems
    ? await env.DB.prepare(`SELECT b.bill_no, b.bill_date, b.party_name, b.party_name_gu, b.party_gstin, b.party_state, b.vehicle_no,
          b.eway_bill_no, i.line_no, i.description, i.description_gu, i.hsn, i.bags, i.qty, i.unit, i.rate, i.amount, i.gst_rate,
          b.taxable_value, b.cgst, b.sgst, b.igst, b.total, b.status, b.payment_status
        FROM (SELECT * FROM bills ${sql}) b JOIN bill_items i ON i.bill_id = b.id
        ORDER BY ${order.replace(/\b(bill_date|id|total)\b/g, 'b.$1')}, i.line_no LIMIT 20000`).bind(...args).all()
    : await env.DB.prepare(`SELECT bill_no, bill_date, party_name, party_name_gu, party_gstin, party_state, vehicle_no, eway_bill_no,
          subtotal, discount, freight, taxable_value, cgst, sgst, igst, round_off, total, status, payment_status, source
        FROM bills ${sql} ORDER BY ${order} LIMIT 20000`).bind(...args).all();
  const cols = results.length ? Object.keys(results[0]) : ['bill_no'];
  const csv = '﻿' + [cols.join(','), ...results.map(r => cols.map(c => csvEscape(r[c])).join(','))].join('\r\n');
  const name = `scw-bills-${new Date().toISOString().slice(0, 10)}${withItems ? '-items' : ''}.csv`;
  return new Response(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"` } });
}

export async function dashboard(env) {
  const today = istToday();
  const monthStart = today.slice(0, 8) + '01';
  const live = "status <> 'cancelled'";
  const [t, m, all, monthly, top, pendingEwb] = await Promise.all([
    env.DB.prepare(`SELECT COUNT(*) bills, COALESCE(SUM(total),0) total FROM bills WHERE ${live} AND bill_date = ?`).bind(today).first(),
    env.DB.prepare(`SELECT COUNT(*) bills, COALESCE(SUM(total),0) total FROM bills WHERE ${live} AND bill_date >= ?`).bind(monthStart).first(),
    env.DB.prepare(`SELECT COUNT(*) bills, COALESCE(SUM(total),0) total,
        COALESCE(SUM(CASE WHEN payment_status <> 'paid' THEN total ELSE 0 END),0) unpaid FROM bills WHERE ${live}`).first(),
    env.DB.prepare(`SELECT SUBSTR(bill_date,1,7) month, COUNT(*) bills, SUM(total) total FROM bills
        WHERE ${live} AND bill_date >= date('now','+330 minutes','-11 months','start of month') GROUP BY month ORDER BY month`).all(),
    env.DB.prepare(`SELECT party_name, MAX(party_name_gu) party_name_gu, COUNT(*) bills, SUM(total) total FROM bills WHERE ${live}
        GROUP BY party_name ORDER BY total DESC LIMIT 5`).all(),
    env.DB.prepare(`SELECT COUNT(*) n FROM bills WHERE ${live} AND eway_status <> 'generated' AND total >= 50000`).first(),
  ]);
  return json({ today: t, month: m, all_time: all, monthly: monthly.results, top_parties: top.results,
    pending_eway_over_50k: pendingEwb.n });
}
