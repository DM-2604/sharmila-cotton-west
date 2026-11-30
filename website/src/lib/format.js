const moneyFmt = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const intFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const qtyFmt = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 3 });

export const r2 = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
/** 155555 -> "1,55,555.00" */
export const money = n => moneyFmt.format(Number(n) || 0);
/** 155555 -> "₹1,55,555.00" */
export const inr = n => '₹' + money(n);
/** Compact for dashboard tiles: ₹12.5 L, ₹1.2 Cr */
export function inrShort(n) {
  const v = Number(n) || 0;
  if (Math.abs(v) >= 1e7) return '₹' + (v / 1e7).toFixed(2).replace(/\.?0+$/, '') + ' Cr';
  if (Math.abs(v) >= 1e5) return '₹' + (v / 1e5).toFixed(2).replace(/\.?0+$/, '') + ' L';
  return '₹' + intFmt.format(v);
}
export const int = n => intFmt.format(Number(n) || 0);
export const qty = n => qtyFmt.format(Number(n) || 0);
/** "2026-11-30" -> "30-11-2026" */
export function date(iso) {
  if (!iso) return '';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : String(iso);
}
export const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + money(Math.abs(n));
/** Today in IST as YYYY-MM-DD */
export function todayIso() {
  const d = new Date(Date.now() + 330 * 60000);
  return d.toISOString().slice(0, 10);
}
/** "123456789012" -> "1234 5678 9012" */
export const ewb = s => (s ? String(s).replace(/(\d{4})(?=\d)/g, '$1 ') : '');
/** Values like "[Phone – to be added]" are placeholders: hide them on the public site. */
export const isReal = v => !!v && !/^\s*\[.*\]\s*$/.test(String(v));
export const titleCase = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
/** "9726466743" -> "+91 97264 66743" */
export function prettyPhone(v) {
  const d = String(v || '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  return d.length === 10 ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : v;
}
