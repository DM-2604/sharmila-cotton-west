// Cloudflare D1 and Workers KV accessed over Cloudflare's REST API, shaped like the Worker bindings
// (env.DB / env.IMAGES_KV) so the same API code (src/) runs on Vercel unchanged.
// Needs a Cloudflare API token with: Account › D1 › Edit, and Account › Workers KV Storage › Edit.

const API = base => base || 'https://api.cloudflare.com/client/v4';

export function d1Http({ accountId, databaseId, token, apiBase }) {
  const url = `${API(apiBase)}/accounts/${accountId}/d1/database/${databaseId}/query`;
  const norm = v => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v);
  async function post(payload) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.success) {
      const err = new Error((j.errors || []).map(e => e.message).join('; ') || `D1 HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return (j.result || []).map(r => ({ results: r.results || [], meta: r.meta || {}, success: true }));
  }
  async function exec(sql, params) {
    return (await post({ sql, params: params.map(norm) }))[0] || { results: [], meta: {}, success: true };
  }
  // A batch goes out as ONE request ({ batch: [...] }), like the Worker binding's db.batch(): one round trip,
  // statements run in order. If the API ever rejects the batch form itself (nothing was run), fall back to one by one.
  let batchForm = true;
  async function batch(stmts) {
    if (!stmts.length) return [];
    if (batchForm) {
      try {
        const out = await post({ batch: stmts.map(s => ({ sql: s.sql, params: s.params.map(norm) })) });
        if (out.length !== stmts.length) throw new Error(`D1 batch returned ${out.length} results for ${stmts.length} statements`);
        return out;
      } catch (e) {
        if (!(e.status === 400 && /batch|sql|required|schema|invalid request/i.test(e.message) && !/constraint|UNIQUE|no such|syntax/i.test(e.message))) throw e;
        batchForm = false;                          // the request was refused as a whole: safe to retry one by one
      }
    }
    const out = [];
    for (const s of stmts) out.push(await exec(s.sql, s.params));
    return out;
  }
  class Stmt {
    constructor(sql, params = []) { this.sql = sql; this.params = params; }
    bind(...p) { return new Stmt(this.sql, p); }
    async all() { return exec(this.sql, this.params); }
    async run() { return this.all(); }
    async first(col) {
      const { results } = await this.all();
      const row = results[0] ?? null;
      return col ? (row ? row[col] ?? null : null) : row;
    }
  }
  return {
    prepare: sql => new Stmt(sql),
    batch,
  };
}

export function kvHttp({ accountId, namespaceId, token, apiBase }) {
  const base = `${API(apiBase)}/accounts/${accountId}/storage/kv/namespaces/${namespaceId}`;
  const auth = { Authorization: `Bearer ${token}` };
  return {
    async put(key, value, { metadata } = {}) {
      const fd = new FormData();
      fd.append('value', new Blob([value]));
      fd.append('metadata', JSON.stringify(metadata || {}));
      const res = await fetch(`${base}/values/${encodeURIComponent(key)}`, { method: 'PUT', headers: auth, body: fd });
      if (!res.ok) throw new Error(`Image storage error (KV ${res.status})`);
    },
    async getWithMetadata(key) {
      const res = await fetch(`${base}/values/${encodeURIComponent(key)}`, { headers: auth });
      if (res.status === 404) return { value: null, metadata: null };
      if (!res.ok) throw new Error(`Image storage error (KV ${res.status})`);
      const value = await res.arrayBuffer();
      // Content type from the key's extension (keys are always "...-<id>.jpg|png|webp|gif|avif"): saves a second request.
      const ext = (key.match(/\.(\w+)$/) || [])[1] || 'jpg';
      return { value, metadata: { contentType: `image/${ext === 'jpg' ? 'jpeg' : ext}` } };
    },
  };
}

// Build the Worker-style env from environment variables.
export function envFromProcess(p) {
  const common = { accountId: p.CF_ACCOUNT_ID, token: p.CF_API_TOKEN, apiBase: p.CF_API_BASE };
  return {
    DB: d1Http({ ...common, databaseId: p.CF_D1_DATABASE_ID }),
    IMAGES_KV: p.CF_KV_NAMESPACE_ID ? kvHttp({ ...common, namespaceId: p.CF_KV_NAMESPACE_ID }) : undefined,
    JWT_SECRET: p.JWT_SECRET,
    ALLOWED_ORIGINS: p.ALLOWED_ORIGINS || '*',
    EWB_PROVIDER: p.EWB_PROVIDER || 'none',
    EWB_API_BASE: p.EWB_API_BASE, EWB_CLIENT_ID: p.EWB_CLIENT_ID, EWB_CLIENT_SECRET: p.EWB_CLIENT_SECRET,
    EWB_USERNAME: p.EWB_USERNAME, EWB_PASSWORD: p.EWB_PASSWORD, EWB_GSTIN: p.EWB_GSTIN,
  };
}
