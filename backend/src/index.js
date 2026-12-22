// Sharmila Cotton West — API (Cloudflare Worker + D1 + optional R2 for images)
import { HttpError, json, body, required, financialYear, istToday, slugify, corsHeaders, hashPassword, verifyPassword, signJwt, verifyJwt } from './util.js';
import { getSettings, setSettingsCache, getBill, createBill, updateBill, listBills, exportBills, dashboard } from './bills.js';
import { generateEwayBill, saveEwayBill, eWayJson, checkEway, getEwbConfig, saveEwbConfig, testEwbConnection, listEwayBills } from './ewaybill.js';
import { getBackupConfig, saveBackupConfig, googleConnectUrl, googleCallback, googleDisconnect, checkBackupConnection, runBackup, scheduledBackup } from './backup.js';
import { suggest, ensureBilingual, isGujarati, learn } from './translit.js';

const PUBLIC_SETTING_KEYS = ['company_name', 'company_name_gu', 'tagline', 'address', 'city', 'state', 'pincode', 'phone', 'email', 'gstin', 'maps_url', 'about', 'whatsapp'];

// ---------- tiny router ----------
const routes = [];
const add = (method, path, auth, handler) => {
  const keys = [];
  const re = new RegExp('^' + path.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
  routes.push({ method, re, keys, auth, handler });
};

// The user row is re-checked at most every 30 s per user (disabling a user or changing a login clears it at once).
const userCache = new Map();
const forgetUser = id => userCache.delete(Number(id));
async function authUser(req, env) {
  const h = req.headers.get('Authorization') || '';
  const claims = h.startsWith('Bearer ') ? await verifyJwt(h.slice(7), env.JWT_SECRET) : null;
  if (!claims) throw new HttpError(401, 'Please log in');
  const hit = userCache.get(Number(claims.sub));
  if (hit && Date.now() - hit.at < 30_000) return { ...hit.user };
  const user = await env.DB.prepare('SELECT id, name, username, role, active FROM users WHERE id = ?').bind(claims.sub).first();
  if (!user || !user.active) { forgetUser(claims.sub); throw new HttpError(401, 'Account disabled'); }
  userCache.set(Number(claims.sub), { at: Date.now(), user });
  return { ...user };
}

// Generic CRUD helper for simple tables
function crud(table, fields, { orderBy = 'id DESC', search = [], before = async x => x } = {}) {
  const pick = b => Object.fromEntries(fields.filter(f => b[f] !== undefined).map(f => [f, b[f] === '' ? null : b[f]]));
  return {
    list: async (env, url) => {
      const where = [], args = [];
      const q = url.searchParams.get('q');
      if (q && search.length) { where.push('(' + search.map(c => `${c} LIKE ?`).join(' OR ') + ')'); search.forEach(() => args.push(`%${q}%`)); }
      for (const f of fields) if (url.searchParams.has(f)) { where.push(`${f} = ?`); args.push(url.searchParams.get(f)); }
      const { results } = await env.DB.prepare(`SELECT * FROM ${table} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${orderBy} LIMIT 1000`).bind(...args).all();
      return json(results);
    },
    get: async (env, id) => {
      const row = await env.DB.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first();
      if (!row) throw new HttpError(404, 'Not found');
      return json(row);
    },
    create: async (env, req) => {
      const row = await before(pick(await body(req)), true, env);
      const cols = Object.keys(row);
      return json(await env.DB.prepare(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')}) RETURNING *`).bind(...cols.map(c => row[c])).first(), 201);
    },
    update: async (env, req, id) => {
      const row = await before(pick(await body(req)), false, env);
      const cols = Object.keys(row);
      if (!cols.length) throw new HttpError(400, 'Nothing to update');
      const updated = await env.DB.prepare(`UPDATE ${table} SET ${cols.map(c => `${c} = ?`).join(', ')} WHERE id = ? RETURNING *`).bind(...cols.map(c => row[c]), id).first();
      if (!updated) throw new HttpError(404, 'Not found');
      return json(updated);
    },
    remove: async (env, id) => {
      await env.DB.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(id).run();
      return json({ ok: true });
    },
  };
}

// Fill the missing language on create, or on update when the form sent both name fields.
const bilingual = async (env, r, isNew, en, gu, kind) => {
  const typedBoth = r[en] && r[gu];                 // user supplied/corrected both -> learn from it
  if (isNew || (en in r && gu in r)) await ensureBilingual(env, r, en, gu, kind);
  if (typedBoth) await learn(env, r[en], r[gu]);
  return r;
};

const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
const products = crud('products', ['name', 'name_gu', 'slug', 'category', 'description', 'hsn', 'unit', 'rate', 'gst_rate', 'image_url', 'show_on_website', 'sort_order'],
  { orderBy: 'sort_order, name', search: ['name', 'name_gu', 'category', 'hsn'],
    before: async (r, isNew, env) => { await bilingual(env, r, isNew, 'name', 'name_gu', 'product'); if (isNew) required(r, ['name']); if (r.name && !r.slug) r.slug = slugify(r.name) + '-' + Date.now().toString(36); if (!isNew) r.updated_at = now(); return r; } });
const gallery = crud('gallery', ['type', 'title', 'caption', 'album', 'image_url', 'product_id', 'taken_on', 'sort_order'],
  { orderBy: 'sort_order, id DESC', search: ['title', 'caption', 'album'], before: async (r, isNew) => { if (isNew) required(r, ['image_url']); return r; } });
const parties = crud('parties', ['name', 'name_gu', 'gstin', 'address', 'city', 'state', 'state_code', 'pincode', 'phone', 'email'],
  { orderBy: 'name', search: ['name', 'name_gu', 'gstin', 'city', 'phone'],
    before: async (r, isNew, env) => {
      await bilingual(env, r, isNew, 'name', 'name_gu', 'name');
      if (isNew) required(r, ['name']);
      if (r.gstin) { r.gstin = r.gstin.toUpperCase().trim(); if (!r.state_code) r.state_code = r.gstin.slice(0, 2); }
      if (!isNew) r.updated_at = now(); return r;
    } });
const inquiries = crud('inquiries', ['name', 'phone', 'email', 'message', 'handled'], { orderBy: 'id DESC', search: ['name', 'phone', 'message'] });

const adminOnly = u => { if (u.role !== 'admin') throw new HttpError(403, 'Admin only'); };

// ---------- PUBLIC (website) ----------
add('GET', '/api/health', false, () => json({ ok: true, service: 'scw-api' }));
add('GET', '/api/public/site', false, async (env) => {
  const s = await getSettings(env);
  return json(Object.fromEntries(PUBLIC_SETTING_KEYS.map(k => [k, s[k] ?? null])), 200, { 'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=86400' });
});
add('GET', '/api/public/products', false, async (env) => {
  const { results } = await env.DB.prepare(`SELECT id, name, name_gu, slug, category, description, unit, image_url FROM products
    WHERE show_on_website = 1 ORDER BY sort_order, name`).all();
  return json(results, 200, { 'Cache-Control': 'public, max-age=120, s-maxage=120, stale-while-revalidate=86400' });
});
add('GET', '/api/public/gallery', false, async (env, { url }) => {
  const type = url.searchParams.get('type');
  const { results } = await env.DB.prepare(`SELECT id, type, title, caption, album, image_url, taken_on FROM gallery
    ${type ? 'WHERE type = ?' : ''} ORDER BY sort_order, id DESC LIMIT 500`).bind(...(type ? [type] : [])).all();
  return json(results, 200, { 'Cache-Control': 'public, max-age=120, s-maxage=120, stale-while-revalidate=86400' });
});
add('POST', '/api/public/inquiry', false, async (env, { req }) => {
  const b = await body(req);
  required(b, ['name']);
  if (!b.phone && !b.email) throw new HttpError(400, 'Phone or email is required');
  await env.DB.prepare('INSERT INTO inquiries (name, phone, email, message) VALUES (?,?,?,?)')
    .bind(String(b.name).slice(0, 120), String(b.phone || '').slice(0, 20), String(b.email || '').slice(0, 120), String(b.message || '').slice(0, 2000)).run();
  return json({ ok: true }, 201);
});
add('GET', '/api/files/:key', false, async (env, { params }) => {
  const key = decodeURIComponent(params.key);
  const cache = { 'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable' };
  if (env.IMAGES) {                       // R2 (if enabled)
    const obj = await env.IMAGES.get(key);
    if (obj) return new Response(obj.body, { headers: { 'Content-Type': obj.httpMetadata?.contentType || 'image/jpeg', ...cache } });
  }
  if (env.IMAGES_KV) {                    // Workers KV (free, no card needed)
    const { value, metadata } = await env.IMAGES_KV.getWithMetadata(key, 'arrayBuffer');
    if (value) return new Response(value, { headers: { 'Content-Type': metadata?.contentType || 'image/jpeg', ...cache } });
  }
  throw new HttpError(404, 'Image not found');
});

// ---------- AUTH ----------
add('GET', '/api/auth/status', false, async (env) => {
  const r = await env.DB.prepare('SELECT COUNT(*) n FROM users').first();
  return json({ needs_setup: r.n === 0 });
});
// First-run: creates the first admin. Disabled automatically once any user exists.
add('POST', '/api/auth/setup', false, async (env, { req }) => {
  const r = await env.DB.prepare('SELECT COUNT(*) n FROM users').first();
  if (r.n > 0) throw new HttpError(403, 'Setup already completed');
  const b = await body(req);
  required(b, ['name', 'username', 'password']);
  if (!String(b.password ?? '')) throw new HttpError(400, 'Password is required');
  await env.DB.prepare("INSERT INTO users (name, username, password_hash, role) VALUES (?,?,?,'admin')")
    .bind(b.name, String(b.username).toLowerCase().trim(), await hashPassword(b.password)).run();
  return json({ ok: true }, 201);
});
add('POST', '/api/auth/login', false, async (env, { req }) => {
  const b = await body(req);
  required(b, ['username', 'password']);
  const u = await env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(String(b.username).toLowerCase().trim()).first();
  if (!u || !u.active || !(await verifyPassword(b.password, u.password_hash))) throw new HttpError(401, 'Wrong username or password');
  const token = await signJwt({ sub: u.id, role: u.role }, env.JWT_SECRET);
  return json({ token, user: { id: u.id, name: u.name, username: u.username, role: u.role } });
});
add('GET', '/api/auth/me', true, async (env, { user }) => json(user));
// Own login: change the login ID (username/email) and/or the password. Any non-empty password is accepted.
add('POST', '/api/auth/change-password', true, async (env, { req, user }) => {
  const b = await body(req);
  required(b, ['old_password']);
  const u = await env.DB.prepare('SELECT password_hash FROM users WHERE id = ?').bind(user.id).first();
  if (!u || !(await verifyPassword(b.old_password, u.password_hash))) throw new HttpError(400, 'Current password is wrong');
  const sets = [], args = [];
  const newName = String(b.new_username ?? '').toLowerCase().trim();
  if (newName && newName !== user.username) {
    const taken = await env.DB.prepare('SELECT id FROM users WHERE username = ? AND id <> ?').bind(newName, user.id).first();
    if (taken) throw new HttpError(409, 'That login ID is already used by another user');
    sets.push('username = ?'); args.push(newName);
  }
  if (String(b.new_password ?? '')) { sets.push('password_hash = ?'); args.push(await hashPassword(String(b.new_password))); }
  if (!sets.length) throw new HttpError(400, 'Nothing to change');
  await env.DB.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).bind(...args, user.id).run();
  forgetUser(user.id);
  const me = await env.DB.prepare('SELECT id, name, username, role FROM users WHERE id = ?').bind(user.id).first();
  return json({ ok: true, user: me });
});

// ---------- TRANSLATE (English <-> Gujarati suggestions) ----------
// body: { text, to?: 'gu'|'en' (auto-detected if omitted), kind?: 'name'|'product' }
add('POST', '/api/translate', true, async (env, { req }) => {
  const b = await body(req);
  const text = String(b.text || '').slice(0, 300);
  const to = b.to === 'gu' || b.to === 'en' ? b.to : (isGujarati(text) ? 'en' : 'gu');
  return json({ to, suggestions: await suggest(env, text, to, b.kind === 'product' ? 'product' : 'name') });
});

// ---------- USERS (admin) ----------
add('GET', '/api/users', true, async (env, { user }) => {
  adminOnly(user);
  const { results } = await env.DB.prepare('SELECT id, name, username, role, active, created_at FROM users ORDER BY name').all();
  return json(results);
});
add('POST', '/api/users', true, async (env, { req, user }) => {
  adminOnly(user);
  const b = await body(req);
  required(b, ['name', 'username', 'password']);
  if (!String(b.password ?? '')) throw new HttpError(400, 'Password is required');
  const res = await env.DB.prepare('INSERT INTO users (name, username, password_hash, role) VALUES (?,?,?,?)')
    .bind(b.name, String(b.username).toLowerCase().trim(), await hashPassword(b.password), b.role === 'admin' ? 'admin' : 'staff').run();
  return json({ id: res.meta.last_row_id }, 201);
});
add('PUT', '/api/users/:id', true, async (env, { req, user, params }) => {
  adminOnly(user);
  const b = await body(req);
  if (Number(params.id) === user.id && (b.active === false || b.active === 0 || b.role === 'staff')) throw new HttpError(400, 'You cannot disable or demote your own account');
  const sets = [], args = [];
  if (b.name) { sets.push('name = ?'); args.push(b.name); }
  if (b.username) {
    const un = String(b.username).toLowerCase().trim();
    const taken = await env.DB.prepare('SELECT id FROM users WHERE username = ? AND id <> ?').bind(un, params.id).first();
    if (taken) throw new HttpError(409, 'That login ID is already used by another user');
    sets.push('username = ?'); args.push(un);
  }
  if (b.role) { sets.push('role = ?'); args.push(b.role === 'admin' ? 'admin' : 'staff'); }
  if (b.active !== undefined) { sets.push('active = ?'); args.push(b.active ? 1 : 0); }
  if (b.password) {
    if (!String(b.password ?? '')) throw new HttpError(400, 'Password is required');
    sets.push('password_hash = ?'); args.push(await hashPassword(b.password));
  }
  if (!sets.length) throw new HttpError(400, 'Nothing to update');
  await env.DB.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).bind(...args, params.id).run();
  forgetUser(params.id);
  return json({ ok: true });
});

// ---------- SETTINGS ----------
add('GET', '/api/settings', true, async (env) => json(await getSettings(env)));
add('PUT', '/api/settings', true, async (env, { req, user }) => {
  adminOnly(user);
  const b = await body(req);
  const changes = Object.fromEntries(Object.entries(b).filter(([k]) => /^[a-z_]{2,40}$/.test(k)).map(([k, v]) => [k, v == null ? '' : String(v)]));
  if ('bill_prefix' in changes) {
    // Keeps every invoice number within 16 characters (see billPrefixFor in bills.js).
    changes.bill_prefix = changes.bill_prefix.trim().toUpperCase();
    if (!/^[A-Z0-9-]{1,5}$/.test(changes.bill_prefix)) throw new HttpError(400, 'Bill number prefix: 1 to 5 letters or digits (e.g. SCW), so invoice numbers stay within 16 characters.');
  }
  if ('ewb_min_amount' in changes && changes.ewb_min_amount.trim() && !/^\d{1,9}$/.test(changes.ewb_min_amount.replace(/[,\s₹]/g, ''))) {
    throw new HttpError(400, 'E-way bill amount must be a whole number of rupees, e.g. 50000.');
  }
  if ('bill_start_no' in changes && changes.bill_start_no.trim() && !/^\d{1,4}$/.test(changes.bill_start_no.trim())) {
    throw new HttpError(400, 'Next invoice number must be a number from 1 to 9999.');
  }
  // The start number applies to the financial year in which it is set; the next year numbers from 0001 again.
  if ('bill_start_no' in changes) {
    const cur = await getSettings(env, { fresh: true });
    if (changes.bill_start_no !== (cur.bill_start_no ?? '')) changes.bill_start_fy = financialYear(istToday());
  }
  if (Object.keys(changes).length) {
    // Every changed key in one statement (one round trip), then the full list back in the same batch.
    const [, all] = await env.DB.batch([
      env.DB.prepare(`INSERT INTO settings (key, value) SELECT j.key, j.value FROM json_each(?) j WHERE true
        ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(JSON.stringify(changes)),
      env.DB.prepare('SELECT key, value FROM settings'),
    ]);
    const value = Object.fromEntries(all.results.map(r => [r.key, r.value]));
    setSettingsCache(value);
    return json(value);
  }
  return json(await getSettings(env, { fresh: true }));
});

// ---------- UPLOADS (R2) ----------
add('POST', '/api/uploads', true, async (env, { req, url }) => {
  if (!env.IMAGES && !env.IMAGES_KV) throw new HttpError(501, 'Image storage is not configured. Paste an image URL instead.');
  const form = await req.formData();
  const file = form.get('file');
  if (!file || typeof file === 'string') throw new HttpError(400, 'file is required');
  if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(file.type)) throw new HttpError(400, 'Only JPG, PNG, WEBP, GIF or AVIF images');
  if (file.size > 8 * 1024 * 1024) throw new HttpError(400, 'Image must be under 8 MB');
  const ext = file.type.split('/')[1].replace('jpeg', 'jpg');
  const key = `${form.get('folder') === 'memory' ? 'memories' : 'products'}-${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  if (env.IMAGES) await env.IMAGES.put(key, file.stream(), { httpMetadata: { contentType: file.type } });
  else await env.IMAGES_KV.put(key, await file.arrayBuffer(), { metadata: { contentType: file.type } });
  return json({ key, url: `${url.origin}/api/files/${encodeURIComponent(key)}` }, 201);
});

// ---------- MASTER DATA ----------
for (const [path, h] of [['products', products], ['gallery', gallery], ['parties', parties]]) {
  add('GET', `/api/${path}`, true, (env, { url }) => h.list(env, url));
  add('GET', `/api/${path}/:id`, true, (env, { params }) => h.get(env, params.id));
  add('POST', `/api/${path}`, true, (env, { req }) => h.create(env, req));
  add('PUT', `/api/${path}/:id`, true, (env, { req, params }) => h.update(env, req, params.id));
  add('DELETE', `/api/${path}/:id`, true, (env, { params }) => h.remove(env, params.id));
}
add('GET', '/api/inquiries', true, (env, { url }) => inquiries.list(env, url));
add('PUT', '/api/inquiries/:id', true, (env, { req, params }) => inquiries.update(env, req, params.id));

// ---------- BILLS ----------
add('GET', '/api/dashboard', true, (env) => dashboard(env));
add('GET', '/api/bills', true, (env, { url }) => listBills(env, url));
add('GET', '/api/bills/export', true, (env, { url }) => exportBills(env, url));
add('GET', '/api/bills/:id', true, async (env, { params }) => json(await getBill(env, params.id)));
add('POST', '/api/bills', true, (env, { req, user }) => createBill(env, req, user));
add('PUT', '/api/bills/:id', true, (env, { req, params }) => updateBill(env, req, params.id));
add('PATCH', '/api/bills/:id/payment', true, async (env, { req, params }) => {
  const b = await body(req);
  if (!['unpaid', 'partial', 'paid'].includes(b.payment_status)) throw new HttpError(400, 'Invalid payment_status');
  await env.DB.prepare("UPDATE bills SET payment_status = ?, updated_at = datetime('now') WHERE id = ?").bind(b.payment_status, params.id).run();
  return json(await getBill(env, params.id));
});
// Cancelling a bill that has a live e-way bill needs { "ewb_cancelled": true }: the EWB must be cancelled on the portal too.
add('POST', '/api/bills/:id/cancel', true, async (env, { req, params }) => {
  const bill = await env.DB.prepare('SELECT eway_status, eway_bill_no FROM bills WHERE id = ?').bind(params.id).first();
  if (!bill) throw new HttpError(404, 'Bill not found');
  const b = await req.json().catch(() => ({}));
  if (bill.eway_status === 'generated' && !b.ewb_cancelled) {
    throw new HttpError(409, `E-way bill ${bill.eway_bill_no} is active. Cancel it on ewaybillgst.gov.in first (within 24 hours of generation), then confirm.`);
  }
  await env.DB.prepare(`UPDATE bills SET status = 'cancelled', updated_at = datetime('now'),
    eway_status = CASE WHEN eway_status = 'generated' THEN 'cancelled' ELSE eway_status END WHERE id = ?`).bind(params.id).run();
  return json(await getBill(env, params.id));
});
add('DELETE', '/api/bills/:id', true, async (env, { params, user }) => {
  adminOnly(user);
  const b = await getBill(env, params.id);
  if (b.status !== 'draft') throw new HttpError(409, 'Only draft bills can be deleted; cancel final bills instead');
  await env.DB.batch([env.DB.prepare('DELETE FROM bill_items WHERE bill_id = ?').bind(params.id), env.DB.prepare('DELETE FROM bills WHERE id = ?').bind(params.id)]);
  return json({ ok: true });
});
add('POST', '/api/bills/:id/eway-bill', true, (env, { params }) => generateEwayBill(env, params.id));
add('PUT', '/api/bills/:id/eway-bill', true, (env, { req, params }) => saveEwayBill(env, req, params.id));
add('GET', '/api/bills/:id/eway-json', true, (env, { params }) => eWayJson(env, params.id));
add('GET', '/api/bills/:id/eway-check', true, (env, { params }) => checkEway(env, params.id));
// E-way bill connection (admin only). Secrets are write-only.
add('GET', '/api/eway/bills', true, (env, { url }) => listEwayBills(env, url));
add('GET', '/api/eway/config', true, async (env, { user }) => { adminOnly(user); return json(await getEwbConfig(env)); });
add('PUT', '/api/eway/config', true, (env, { req, user }) => { adminOnly(user); return saveEwbConfig(env, req); });
add('POST', '/api/eway/test', true, (env, { req, user }) => { adminOnly(user); return testEwbConnection(env, req); });

// Google Drive backup (admin). The OAuth callback is opened by Google in the browser, so it has no login header;
// it is protected by a signed, 15-minute state token instead.
add('GET', '/api/backup', true, async (env, { url, user }) => { adminOnly(user); return json(await getBackupConfig(env, url.origin)); });
add('PUT', '/api/backup', true, (env, { req, user }) => { adminOnly(user); return saveBackupConfig(env, req); });
add('GET', '/api/backup/google/connect', true, (env, { url, user }) => { adminOnly(user); return googleConnectUrl(env, user, url.origin, url.searchParams.get('return') || ''); });
add('GET', '/api/backup/google/callback', false, (env, { url }) => googleCallback(env, url));
add('POST', '/api/backup/google/disconnect', true, (env, { user }) => { adminOnly(user); return googleDisconnect(env); });
add('POST', '/api/backup/check', true, (env, { user }) => { adminOnly(user); return checkBackupConnection(env); });
add('POST', '/api/backup/run', true, async (env, { user }) => { adminOnly(user); return json(await runBackup(env, 'manual')); });

export default {
  // Cron (wrangler.toml [triggers]): 18:20 UTC = 23:50 IST → nightly Google Drive backup.
  async scheduled(event, env, ctx) { ctx.waitUntil(scheduledBackup(env)); },
  async fetch(req, env) {
    const cors = corsHeaders(env, req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const url = new URL(req.url);
    let res;
    try {
      const route = routes.find(r => r.method === req.method && r.re.test(url.pathname));
      if (!route) throw new HttpError(404, 'Route not found');
      const m = url.pathname.match(route.re);
      const params = Object.fromEntries(route.keys.map((k, i) => [k, m[i + 1]]));
      const user = route.auth ? await authUser(req, env) : null;
      res = await route.handler(env, { req, url, params, user });
    } catch (e) {
      const status = e.status || (String(e.message).includes('UNIQUE') ? 409 : 500);
      if (status === 500) console.error(e);
      res = json({ error: status === 500 ? 'Server error' : (String(e.message).includes('UNIQUE') ? 'Already exists (duplicate value)' : e.message) }, status);
    }
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
    return out;
  },
};
