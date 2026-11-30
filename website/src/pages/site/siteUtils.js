// Small helpers for the public pages.

/**
 * GSTIN to show publicly, or '' when it is missing, a "[…]" placeholder, malformed,
 * or the well-known sample number (ABCDE1234F) that templates ship with.
 */
export function publicGstin(v) {
  const g = String(v || '').trim().toUpperCase();
  if (!g || g.startsWith('[')) return '';
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g)) return '';
  if (g.includes('ABCDE1234F')) return '';
  return g;
}
