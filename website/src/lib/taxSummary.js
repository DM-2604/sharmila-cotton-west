// HSN-wise tax summary: groups bill items by HSN + GST rate.
// Discount and freight are spread across lines in proportion to line value (same as the server),
// so the group taxable values add up to the bill's taxable value.
//
// Manual tax (bill.tax_manual): staff typed the CGST/SGST/IGST amounts. Each stored amount is then
// spread over the HSN groups in proportion to the auto tax of each group (or its taxable value when
// the items carry no GST rate), to the paisa, so every column of the summary ties exactly to the
// stored totals. The rate column then shows the effective rate (group tax ÷ group taxable).
import { r2 } from './format.js';

// Split `total` (rupees) over `weights` in paise using the largest-remainder method: the parts always add up exactly.
function allocate(total, weights) {
  const cents = Math.round((Number(total) || 0) * 100);
  const sum = weights.reduce((s, w) => s + w, 0);
  const ws = sum > 0 ? weights : weights.map(() => 1);
  const wsum = sum > 0 ? sum : ws.length;
  const raw = ws.map(w => (cents * w) / wsum);
  const parts = raw.map(Math.floor);
  let rest = cents - parts.reduce((s, p) => s + p, 0);
  const order = raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; rest > 0 && order.length; k = (k + 1) % order.length, rest--) parts[order[k][1]] += 1;
  return parts.map(p => p / 100);
}

export function hsnSummary(bill) {
  const items = bill.items || [];
  const subtotal = items.reduce((s, it) => s + (Number(it.amount) || 0), 0);
  const discount = Number(bill.discount) || 0;
  const freight = Number(bill.freight) || 0;
  const manual = !!Number(bill.tax_manual);
  const groups = new Map();
  for (const it of items) {
    const rate = Number(it.gst_rate) || 0;
    const key = `${it.hsn || '-'}|${rate}`;
    const share = subtotal ? (Number(it.amount) || 0) / subtotal : 0;
    const taxable = (Number(it.amount) || 0) - discount * share + freight * share;
    const g = groups.get(key) || { hsn: it.hsn || '—', rate, taxable: 0, tax: 0 };
    g.taxable += taxable;
    g.tax += taxable * rate / 100;
    groups.set(key, g);
  }
  const rows = [...groups.values()].map(g => ({ ...g, taxable: r2(g.taxable), tax: r2(g.tax) }));

  // Taxable values tie to the bill's stored taxable value (paise differences only).
  const tdiff = r2((Number(bill.taxable_value) || 0) - rows.reduce((s, g) => s + g.taxable, 0));
  if (rows.length && tdiff && Math.abs(tdiff) < 1) {
    const big = rows.reduce((a, b) => (b.taxable > a.taxable ? b : a));
    big.taxable = r2(big.taxable + tdiff);
  }

  const cgstT = r2(Number(bill.cgst) || 0), sgstT = r2(Number(bill.sgst) || 0), igstT = r2(Number(bill.igst) || 0);
  let isIgst = !!Number(bill.is_igst);

  if (manual) {
    const autoTax = rows.reduce((s, g) => s + g.tax, 0);
    const weights = rows.map(g => (autoTax > 0 ? g.tax : Math.max(g.taxable, 0)));
    const c = allocate(cgstT, weights), s = allocate(sgstT, weights), i = allocate(igstT, weights);
    rows.forEach((g, k) => {
      g.cgst = c[k]; g.sgst = s[k]; g.igst = i[k]; g.tax = r2(g.cgst + g.sgst + g.igst);
      g.rateLabel = g.taxable > 0 ? `${r2(g.tax / g.taxable * 100)}%` : '—';
    });
    isIgst = igstT > 0 && !cgstT && !sgstT;
  } else {
    // Reconcile paise differences so the summary ties to the bill's stored tax.
    const billTax = r2(cgstT + sgstT + igstT);
    const diff = r2(billTax - rows.reduce((s, g) => s + g.tax, 0));
    if (rows.length && diff && Math.abs(diff) < 1) {
      const big = rows.reduce((a, b) => (b.tax > a.tax ? b : a));
      big.tax = r2(big.tax + diff);
    }
    for (const g of rows) {
      if (isIgst) { g.igst = g.tax; g.cgst = 0; g.sgst = 0; g.rateLabel = `${g.rate}%`; }
      else { g.cgst = r2(g.tax / 2); g.sgst = r2(g.tax - g.cgst); g.igst = 0; g.rateLabel = `${r2(g.rate / 2)}% + ${r2(g.rate / 2)}%`; }
    }
  }
  const totals = rows.reduce((t, g) => ({ taxable: r2(t.taxable + g.taxable), cgst: r2(t.cgst + g.cgst),
    sgst: r2(t.sgst + g.sgst), igst: r2(t.igst + g.igst), tax: r2(t.tax + g.tax) }), { taxable: 0, cgst: 0, sgst: 0, igst: 0, tax: 0 });
  // Which tax columns to print: CGST+SGST, IGST, or (only for an unusual manual bill) all three.
  const showCS = manual ? (cgstT > 0 || sgstT > 0) : !isIgst;
  const showI = manual ? igstT > 0 : isIgst;
  return { isIgst, manual, showCS, showI, rows, totals };
}
