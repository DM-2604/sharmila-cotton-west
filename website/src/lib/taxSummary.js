// HSN-wise tax summary: groups bill items by HSN + GST rate.
// Discount and freight are spread across lines in proportion to line value (same as the server),
// so the group taxable values add up to the bill's taxable value.
import { r2 } from './format.js';

export function hsnSummary(bill) {
  const items = bill.items || [];
  const subtotal = items.reduce((s, it) => s + (Number(it.amount) || 0), 0);
  const discount = Number(bill.discount) || 0;
  const freight = Number(bill.freight) || 0;
  const isIgst = !!Number(bill.is_igst);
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

  // Reconcile paise differences so the summary ties to the bill's stored tax.
  const billTax = r2((Number(bill.cgst) || 0) + (Number(bill.sgst) || 0) + (Number(bill.igst) || 0));
  const diff = r2(billTax - rows.reduce((s, g) => s + g.tax, 0));
  if (rows.length && diff && Math.abs(diff) < 1) {
    const big = rows.reduce((a, b) => (b.tax > a.tax ? b : a));
    big.tax = r2(big.tax + diff);
  }
  const tdiff = r2((Number(bill.taxable_value) || 0) - rows.reduce((s, g) => s + g.taxable, 0));
  if (rows.length && tdiff && Math.abs(tdiff) < 1) {
    const big = rows.reduce((a, b) => (b.taxable > a.taxable ? b : a));
    big.taxable = r2(big.taxable + tdiff);
  }
  for (const g of rows) {
    if (isIgst) { g.igst = g.tax; g.cgst = 0; g.sgst = 0; }
    else { g.cgst = r2(g.tax / 2); g.sgst = r2(g.tax - g.cgst); g.igst = 0; }
  }
  const totals = rows.reduce((t, g) => ({ taxable: r2(t.taxable + g.taxable), cgst: r2(t.cgst + g.cgst),
    sgst: r2(t.sgst + g.sgst), igst: r2(t.igst + g.igst), tax: r2(t.tax + g.tax) }), { taxable: 0, cgst: 0, sgst: 0, igst: 0, tax: 0 });
  return { isIgst, rows, totals };
}
