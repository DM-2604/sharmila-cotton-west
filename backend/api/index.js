// Vercel Edge Function: runs the same API as the Cloudflare Worker (src/index.js).
// vercel.json rewrites every /api/* request here with the original path in ?__path=.
import worker from '../src/index.js';
import { envFromProcess } from '../vercel/cloudflare-http.js';

export const config = { runtime: 'edge' };

let env;
export default async function handler(req) {
  if (!env) {
    const missing = ['CF_ACCOUNT_ID', 'CF_API_TOKEN', 'CF_D1_DATABASE_ID', 'JWT_SECRET'].filter(k => !process.env[k]);
    if (missing.length) return new Response(JSON.stringify({ error: `Server not configured: missing ${missing.join(', ')}` }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    env = envFromProcess(process.env);
  }
  const url = new URL(req.url);
  const path = url.searchParams.get('__path');
  if (path !== null) { url.searchParams.delete('__path'); url.pathname = '/' + path.replace(/^\/+/, ''); }
  const hasBody = !['GET', 'HEAD'].includes(req.method);
  const forwarded = new Request(url, { method: req.method, headers: req.headers, body: hasBody ? req.body : undefined, duplex: 'half' });
  return worker.fetch(forwarded, env);
}
