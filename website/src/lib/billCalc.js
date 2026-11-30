// Mirrors calculate() in backend/src/bills.js for the live preview.
// The server stays the source of truth; this never throws.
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
  const cgst = is_igst ? 0 : r2(tax / 2);
  const sgst = is_igst ? 0 : r2(tax - cgst);
  const igst = is_igst ? tax : 0;
  const gross = r2(taxable_value + cgst + sgst + igst);
  const total = Math.round(gross);
  const errors = [];
  if (!items.length) errors.push('Add at least one item with a description and quantity.');
  if (discount > subtotal) errors.push('Discount cannot exceed the subtotal.');
  return { items, subtotal, discount, freight, taxable_value, is_igst, pos, cgst, sgst, igst,
    round_off: r2(total - gross), total, errors };
}
