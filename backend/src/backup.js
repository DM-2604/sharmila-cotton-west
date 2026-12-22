// Daily database backup to Google Drive (Settings → Google Drive backup).
//
// - The admin connects a Google account once (OAuth, scope drive.file: the app only sees files it creates).
// - Every night at 23:50 IST (Worker cron "20 18 * * *") the whole D1 database is written out as SQL,
//   gzipped and uploaded to "SCW Backups" in that Drive:  SCW-backup_22-12-2026_23-50_IST.sql.gz
// - "Check connection" and "Back up now" in Settings use the same code.
// The Google client secret and refresh token are stored AES-GCM encrypted (key from JWT_SECRET), never returned.
import { HttpError, json, body, encryptSecret, decryptSecret, signJwt, verifyJwt } from './util.js';

const PURPOSE = 'gdrive-backup';
const STATE_KEY = secret => `${secret}:gdrive-oauth-state`; // never the login key: a state token must not work as a login
const SCOPES = 'openid email https://www.googleapis.com/auth/drive.file';
const FOLDER_NAME = 'SCW Backups';
const SECRET_KEYS = ['client_secret', 'refresh_token'];

async function readCfg(env) {
  const { results } = await env.DB.prepare('SELECT key, value FROM backup_config').all();
  return Object.fromEntries(results.map(r => [r.key, r.value]));
}
async function writeCfg(env, pairs, dels = []) {
  const stmts = [
    ...pairs.map(([k, v]) => env.DB.prepare(
      "INSERT INTO backup_config (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
    ).bind(k, String(v ?? ''))),
    ...dels.map(k => env.DB.prepare('DELETE FROM backup_config WHERE key = ?').bind(k)),
  ];
  if (stmts.length) await env.DB.batch(stmts);
}
const secretOf = async (env, c, k) => (c[k] ? decryptSecret(c[k], env.JWT_SECRET, PURPOSE).catch(() => '') : '');
const redirectUri = origin => `${origin}/api/backup/google/callback`;

// IST date/time for file names and messages (DD-MM-YYYY, 24 h).
function ist(d = new Date()) {
  const t = new Date(d.getTime() + 330 * 60000);
  const p = n => String(n).padStart(2, '0');
  return { date: `${p(t.getUTCDate())}-${p(t.getUTCMonth() + 1)}-${t.getUTCFullYear()}`, time: `${p(t.getUTCHours())}-${p(t.getUTCMinutes())}`,
    label: `${p(t.getUTCDate())}-${p(t.getUTCMonth() + 1)}-${t.getUTCFullYear()} ${p(t.getUTCHours())}:${p(t.getUTCMinutes())} IST` };
}

// ---------- Settings screen ----------
export async function getBackupConfig(env, origin) {
  const c = await readCfg(env);
  return {
    client_id: c.client_id || '',
    has_client_secret: !!c.client_secret,
    connected: !!c.refresh_token,
    account_email: c.account_email || '',
    enabled: c.enabled !== '0',
    retention_days: Number(c.retention_days || 0),
    redirect_uri: redirectUri(origin),
    schedule: 'Every day at 23:50 IST',
    last: c.last_at ? { at: c.last_at, status: c.last_status || '', file: c.last_file || '', link: c.last_link || '', size: Number(c.last_size || 0),
      error: c.last_error || '', tables: Number(c.last_tables || 0), rows: Number(c.last_rows || 0), trigger: c.last_trigger || '' } : null,
  };
}

export async function saveBackupConfig(env, req) {
  const b = await body(req);
  if (!env.JWT_SECRET) throw new HttpError(500, 'Server is missing JWT_SECRET');
  const sets = [], dels = [];
  if (b.client_id !== undefined) {
    const v = String(b.client_id || '').trim();
    if (v && !/^[\w.-]+\.apps\.googleusercontent\.com$/.test(v)) throw new HttpError(400, 'Client ID should end with .apps.googleusercontent.com');
    sets.push(['client_id', v]);
  }
  if (b.client_secret === '') dels.push('client_secret');
  else if (typeof b.client_secret === 'string') sets.push(['client_secret', await encryptSecret(b.client_secret.trim(), env.JWT_SECRET, PURPOSE)]);
  if (b.enabled !== undefined) sets.push(['enabled', b.enabled ? '1' : '0']);
  if (b.retention_days !== undefined) {
    const n = Number(b.retention_days);
    if (!Number.isInteger(n) || n < 0 || n > 3650) throw new HttpError(400, 'Keep backups for: a whole number of days (0 = keep all)');
    sets.push(['retention_days', n]);
  }
  await writeCfg(env, sets, dels);
  return json({ ok: true });
}

// ---------- Connect a Google account ----------
export async function googleConnectUrl(env, user, origin, returnTo) {
  const c = await readCfg(env);
  if (!c.client_id || !c.client_secret) throw new HttpError(400, 'Enter the Google Client ID and Client secret first, then Save.');
  let ret = '';
  try { const u = new URL(returnTo); if (u.protocol === 'https:' || u.hostname === 'localhost') ret = u.origin + u.pathname; } catch { /* ignore */ }
  const state = await signJwt({ sub: user.id, purpose: PURPOSE, ret, origin }, STATE_KEY(env.JWT_SECRET), 15 * 60);
  const q = new URLSearchParams({ client_id: c.client_id, redirect_uri: redirectUri(origin), response_type: 'code', scope: SCOPES,
    access_type: 'offline', prompt: 'consent select_account', include_granted_scopes: 'true', state });
  return json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${q}` });
}

// Google sends the browser here. Exchange the code, keep the refresh token, go back to Settings.
export async function googleCallback(env, url) {
  const claims = await verifyJwt(url.searchParams.get('state'), STATE_KEY(env.JWT_SECRET));
  const back = (status, msg) => {
    if (!claims?.ret) return new Response(`<p>${msg}</p><p>You can close this window.</p>`, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    const to = new URL(claims.ret);
    to.searchParams.set('drive', status);
    if (status !== 'connected') to.searchParams.set('drive_msg', msg);
    to.hash = 'google-drive-backup';
    return Response.redirect(to.toString(), 302);
  };
  if (!claims || claims.purpose !== PURPOSE) return back('error', 'The link expired. Click "Connect Google account" again.');
  if (url.searchParams.get('error')) return back('error', `Google said: ${url.searchParams.get('error')}. Nothing was changed.`);
  const c = await readCfg(env);
  const secret = await secretOf(env, c, 'client_secret');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code: url.searchParams.get('code') || '', client_id: c.client_id || '', client_secret: secret,
      redirect_uri: redirectUri(claims.origin), grant_type: 'authorization_code' }),
  });
  const t = await res.json().catch(() => ({}));
  if (!res.ok || !t.refresh_token) return back('error', `Could not connect (${t.error_description || t.error || res.status}). Check the Client ID, secret and redirect URI.`);
  let email = '';
  try { email = JSON.parse(atob(t.id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).email || ''; } catch { /* no id_token */ }
  // A different account gets its own folder.
  await writeCfg(env, [['refresh_token', await encryptSecret(t.refresh_token, env.JWT_SECRET, PURPOSE)], ['account_email', email]],
    email !== c.account_email ? ['folder_id'] : []);
  return back('connected', '');
}

export async function googleDisconnect(env) {
  const c = await readCfg(env);
  const rt = await secretOf(env, c, 'refresh_token');
  if (rt) await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(rt)}`, { method: 'POST' }).catch(() => {});
  await writeCfg(env, [], ['refresh_token', 'account_email', 'folder_id']);
  return json({ ok: true });
}

// ---------- Drive helpers ----------
async function accessToken(env, c) {
  if (!c.refresh_token) throw new HttpError(400, 'No Google account is connected. Click "Connect Google account".');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: c.client_id || '', client_secret: await secretOf(env, c, 'client_secret'),
      refresh_token: await secretOf(env, c, 'refresh_token'), grant_type: 'refresh_token' }),
  });
  const t = await res.json().catch(() => ({}));
  if (!res.ok || !t.access_token) {
    const why = t.error === 'invalid_grant'
      ? 'Google no longer accepts the saved connection (access removed, password changed, or the Google app is still in "Testing"). Click "Connect Google account" again.'
      : `Google sign-in failed (${t.error_description || t.error || res.status}). Check the Client ID and Client secret.`;
    throw new HttpError(502, why);
  }
  return t.access_token;
}
async function drive(token, path, init = {}) {
  const res = await fetch(`https://www.googleapis.com${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init.headers || {}) } });
  const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (!res.ok) throw new HttpError(502, `Google Drive error: ${data.error?.message || res.status}`);
  return data;
}
async function ensureFolder(env, c, token) {
  if (c.folder_id) {
    const f = await drive(token, `/drive/v3/files/${c.folder_id}?fields=id,trashed`).catch(() => null);
    if (f && !f.trashed) return c.folder_id;
  }
  const f = await drive(token, '/drive/v3/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }) });
  await writeCfg(env, [['folder_id', f.id]]);
  return f.id;
}

// "Check connection": sign in, read the account and free space, make sure the folder can be used.
export async function checkBackupConnection(env) {
  const c = await readCfg(env);
  if (!c.client_id || !c.client_secret) return json({ ok: false, message: 'Not set up: enter the Google Client ID and Client secret, Save, then Connect.' });
  if (!c.refresh_token) return json({ ok: false, message: 'No Google account connected yet. Click "Connect Google account".' });
  try {
    const token = await accessToken(env, c);
    const about = await drive(token, '/drive/v3/about?fields=user(emailAddress,displayName),storageQuota(limit,usage)');
    await ensureFolder(env, c, token);
    const q = about.storageQuota || {};
    const free = q.limit ? Math.max(0, Number(q.limit) - Number(q.usage || 0)) : null;
    return json({ ok: true, email: about.user?.emailAddress || c.account_email, name: about.user?.displayName || '', folder: FOLDER_NAME,
      free_bytes: free, message: `Working. Connected to ${about.user?.emailAddress || c.account_email}; backups go to "${FOLDER_NAME}".` });
  } catch (e) {
    return json({ ok: false, message: e.message });
  }
}

// ---------- The backup itself ----------
const sqlVal = v => v === null || v === undefined ? 'NULL'
  : typeof v === 'number' ? (Number.isFinite(v) ? String(v) : 'NULL')
  : v instanceof ArrayBuffer || ArrayBuffer.isView(v) ? `X'${[...new Uint8Array(v.buffer || v)].map(b => b.toString(16).padStart(2, '0')).join('')}'`
  : Array.isArray(v) ? `X'${v.map(b => Number(b).toString(16).padStart(2, '0')).join('')}'`
  : `'${String(v).replace(/'/g, "''")}'`;

/** Whole database as SQL that `wrangler d1 execute --file` (or sqlite3) can load. */
export async function dumpDatabase(env) {
  const { results: objs } = await env.DB.prepare(
    "SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY type = 'table' DESC, name"
  ).all();
  const tables = objs.filter(o => o.type === 'table');
  const data = await env.DB.batch(tables.map(t => env.DB.prepare(`SELECT * FROM "${t.name.replace(/"/g, '""')}"`)));
  const out = [`-- Sharmila Cotton West database backup, ${ist().label}`, 'PRAGMA foreign_keys=OFF;'];
  let rows = 0;
  tables.forEach((t, i) => {
    out.push(`${t.sql};`);
    for (const r of data[i].results || []) {
      const cols = Object.keys(r);
      out.push(`INSERT INTO "${t.name}" (${cols.map(k => `"${k}"`).join(',')}) VALUES (${cols.map(k => sqlVal(r[k])).join(',')});`);
      rows++;
    }
  });
  for (const o of objs.filter(o => o.type !== 'table')) out.push(`${o.sql};`);
  return { sql: out.join('\n') + '\n', tables: tables.length, rows };
}

async function gzip(text) {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Export + upload. `trigger`: "daily" (cron) or "manual". Records the result for the Settings screen. */
export async function runBackup(env, trigger = 'manual') {
  const c = await readCfg(env);
  const when = ist();
  const stamp = new Date().toISOString();
  try {
    if (!c.refresh_token) throw new HttpError(400, 'No Google account is connected. Click "Connect Google account".');
    const token = await accessToken(env, c);
    const folder = await ensureFolder(env, c, token);
    const { sql, tables, rows } = await dumpDatabase(env);
    if (!tables) throw new HttpError(500, 'The database export was empty. Nothing uploaded.');
    const gz = await gzip(sql);
    const name = `SCW-backup_${when.date}_${when.time}_IST.sql.gz`;
    const boundary = `scw${crypto.randomUUID()}`;
    const enc = new TextEncoder();
    const head = enc.encode(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({
      name, parents: [folder], mimeType: 'application/gzip',
      description: `Sharmila Cotton West database backup, ${when.label} (${tables} tables, ${rows} rows, ${trigger}).`,
    })}\r\n--${boundary}\r\nContent-Type: application/gzip\r\n\r\n`);
    const tail = enc.encode(`\r\n--${boundary}--`);
    const payload = new Uint8Array(head.length + gz.length + tail.length);
    payload.set(head); payload.set(gz, head.length); payload.set(tail, head.length + gz.length);
    const file = await drive(token, '/upload/drive/v3/files?uploadType=multipart&fields=id,name,size,webViewLink', {
      method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body: payload,
    });
    if (Number(file.size) !== gz.length) throw new HttpError(502, 'Upload size does not match. Please try again.');

    let removed = 0;
    const keep = Number(c.retention_days || 0);
    if (keep > 0) {
      const before = new Date(Date.now() - keep * 86400000).toISOString();
      const q = encodeURIComponent(`'${folder}' in parents and trashed = false and name contains 'SCW-backup_' and createdTime < '${before}'`);
      const old = await drive(token, `/drive/v3/files?q=${q}&fields=files(id)&pageSize=100`);
      for (const f of old.files || []) { await drive(token, `/drive/v3/files/${f.id}`, { method: 'DELETE' }).catch(() => {}); removed++; }
    }
    await writeCfg(env, [['last_at', stamp], ['last_status', 'ok'], ['last_file', name], ['last_link', file.webViewLink || ''],
      ['last_size', gz.length], ['last_tables', tables], ['last_rows', rows], ['last_trigger', trigger], ['last_error', '']]);
    return { ok: true, file: name, link: file.webViewLink || '', size: gz.length, tables, rows, removed, at: stamp };
  } catch (e) {
    await writeCfg(env, [['last_at', stamp], ['last_status', 'error'], ['last_error', String(e.message).slice(0, 400)], ['last_trigger', trigger]]).catch(() => {});
    if (trigger === 'daily') console.error('Daily backup failed:', e.message);
    throw e;
  }
}

/** Cron entry point (23:50 IST). Does nothing until a Google account is connected or when switched off. */
export async function scheduledBackup(env) {
  const c = await readCfg(env).catch(() => ({}));
  if (!c.refresh_token || c.enabled === '0') return;
  await runBackup(env, 'daily').catch(() => {});
}
