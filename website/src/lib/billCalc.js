// Mirrors calculate() in backend/src/bills.js for the live preview.
// The server stays the source of truth; this never throws.
// Manual tax: when input.tax_manual is true, the typed cgst/sgst/igst amounts replace the auto values
// (exactly like the server); the auto values are still returned as auto_cgst/auto_sgst/auto_igst.
import { r2 } from './format.js';

export function calculateBill(input, companyStateCode) {
  const items = (input.items || []).map((it, i) => {
    const qty = Number(it.qty) || 0;
    const rate = Number(it.rate) || 0;
    return { line_no: i + 1, description: String(it.description || '').trim(), hsn: it.hsn || '',
      bags: Number(it.bags) || 0, qty, unit: it.unit || 'KGS', rate, amount: r2(qty * rate), gst_rate: Number(it.gst_rate) || 0 };
  }).filter(it => it.description && it.qty > 0);

  const subtotal = r2(items.reduce((s, it) => s + it.amount, 0));
  const discount = r2(Number(input.discount) || 0);
  const freight = r2(Number(input.freight) || 0);
  const taxable_value = r2(subtotal - discount + freight);
  const pos = String(input.ship_state_code || input.party_state_code || companyStateCode || '').trim();
  const is_igst = pos && companyStateCode && pos !== String(companyStateCode) ? 1 : 0;

  let tax = 0;
  for (const it of items) {
    const share = subtotal ? it.amount / subtotal : 0;
    tax += (it.amount - discount * share + freight * share) * it.gst_rate / 100;
  }
  tax = r2(tax);
  const auto_cgst = is_igst ? 0 : r2(tax / 2);
  const auto_sgst = is_igst ? 0 : r2(tax - auto_cgst);
  const auto_igst = is_igst ? tax : 0;

  const errors = [];
  const tax_manual = input.tax_manual ? 1 : 0;
  let cgst = auto_cgst, sgst = auto_sgst, igst = auto_igst;
  if (tax_manual) {
    let neg = false;
    const amt = v => { const n = r2(Number(v) || 0); if (n < 0) neg = true; return Math.max(n, 0); };
    cgst = amt(input.cgst); sgst = amt(input.sgst); igst = amt(input.igst);
    if (neg) errors.push('Tax amounts cannot be negative.');
  }
  const gross = r2(taxable_value + cgst + sgst + igst);
  const total = Math.round(gross);
  if (!items.length) errors.push('Add at least one item with a description and quantity.');
  if (discount > subtotal) errors.push('Discount cannot exceed the subtotal.');
  const totalTax = r2(cgst + sgst + igst);
  return { items, subtotal, discount, freight, taxable_value,
    is_igst: tax_manual ? (igst > 0 && !cgst && !sgst ? 1 : is_igst) : is_igst, pos,
    tax_manual, cgst, sgst, igst, tax: totalTax, auto_cgst, auto_sgst, auto_igst, auto_tax: tax,
    effective_rate: taxable_value > 0 ? r2(totalTax / taxable_value * 100) : 0,
    round_off: r2(total - gross), total, errors };
}
