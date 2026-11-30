// Text helpers for bilingual (Gujarati + English) names.

/** Trim and collapse runs of spaces. Newlines are kept (each line trimmed) for multi-line fields. */
export function normSpace(s, multiline = false) {
  if (s === null || s === undefined) return s;
  const str = String(s).normalize('NFC');
  if (!multiline) return str.replace(/\s+/g, ' ').trim();
  return str.split(/\r?\n/).map(l => l.replace(/[ \t ]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

const MULTILINE = new Set(['address', 'party_address', 'ship_to', 'notes', 'terms', 'about', 'description', 'caption', 'message']);
const SKIP = /password/i;

/** Deep-clean a JSON payload: normalise spacing on every string except passwords. */
export function cleanPayload(v, key = '') {
  if (typeof v === 'string') return SKIP.test(key) ? v : normSpace(v, MULTILINE.has(key));
  if (Array.isArray(v)) return v.map(x => cleanPayload(x, key));
  if (v && typeof v === 'object' && !(v instanceof Blob)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cleanPayload(x, k)]));
  return v;
}

/** For search: lower-case, NFC, single spaces */
export const searchKey = s => normSpace(String(s || '')).toLowerCase();

const GU = /[઀-૿]/;
export const isGujarati = s => GU.test(String(s || ''));

/** "રમેશભાઈ પટેલ · Rameshbhai Patel" (Gujarati first; drops duplicates/blanks) */
export function biLabel(gu, en) {
  const g = normSpace(gu || ''), e = normSpace(en || '');
  if (g && e && g !== e) return `${g} · ${e}`;
  return g || e;
}
