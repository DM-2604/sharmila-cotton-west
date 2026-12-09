// Small fetch wrapper for the SCW API.
import { cleanPayload } from './text.js';
export const API_BASE = String(import.meta.env.VITE_API_URL || 'https://sharmila-cotton-west-backend-nine.vercel.app').replace(/\/+$/, '');

const TOKEN_KEY = 'scw_token';
export const tokenStore = {
  get() { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set(t) { try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch { /* storage blocked */ } },
};

export class ApiError extends Error {
  constructor(status, message, data) { super(message); this.status = status; this.data = data; }
}

let unauthorizedHandler = null;
export const onUnauthorized = fn => { unauthorizedHandler = fn; };

function buildUrl(path, query) {
  const url = new URL(API_BASE + path);
  if (query) for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  }
  return url.toString();
}

export async function api(path, { method = 'GET', body, query, form, raw = false, auth = true } = {}) {
  const headers = {};
  const token = auth ? tokenStore.get() : null;
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(cleanPayload(body)); }

  let res;
  try {
    res = await fetch(buildUrl(path, query), { method, headers, body: payload });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }
  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  if (!res.ok) {
    const data = isJson ? await res.json().catch(() => null) : null;
    if (res.status === 401 && token && unauthorizedHandler) unauthorizedHandler();
    throw new ApiError(res.status, data?.error || `Request failed (${res.status})`, data);
  }
  if (raw) return res;
  return isJson ? res.json() : res.text();
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Authenticated file download (CSV export etc.)
export async function downloadFile(path, query, fallbackName = 'download') {
  const res = await api(path, { query, raw: true });
  const cd = res.headers.get('content-disposition') || '';
  const m = cd.match(/filename="?([^";]+)"?/i);
  saveBlob(await res.blob(), m ? m[1] : fallbackName);
}

export function downloadJson(obj, filename) {
  saveBlob(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }), filename);
}

// Cached public site profile
let sitePromise = null;
export function getSite() {
  if (!sitePromise) sitePromise = api('/api/public/site', { auth: false }).catch(e => { sitePromise = null; throw e; });
  return sitePromise;
}
