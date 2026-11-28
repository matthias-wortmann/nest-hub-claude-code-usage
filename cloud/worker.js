// Funke cloud mode: a Cloudflare Worker (free plan is enough).
// - serves the dashboard (../public as static assets, with security headers)
// - GET  /api/state?k=<READ_TOKEN>      last numbers your computer pushed
// - POST /api/push   (Bearer PUSH_TOKEN) new numbers from your computer
// - POST /api/log?k=<READ_TOKEN>        short notes from the dashboard (Worker log only)
// The Nest Hub talks only to this Worker, so it keeps working while your computer sleeps.

const MAX_BODY = 64 * 1024;

const CSP = [
  "default-src 'self'",
  "script-src 'self' https://www.gstatic.com", // Cast SDK, only loaded on the Nest Hub
  "connect-src 'self' https://www.gstatic.com ws://localhost:8008", // the SDK talks to the device on :8008
  "img-src 'self' data:",
  "style-src 'self' 'unsafe-inline'", // the Cast SDK injects styles
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const BASE_HEADERS = { 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff' };

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...BASE_HEADERS, 'content-type': 'application/json', 'cache-control': 'no-store' } });

// Constant-time comparison so response times do not leak the key
export function sameSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !b) return false;
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < y.length; i++) diff |= (x[i] || 0) ^ y[i];
  return diff === 0;
}

function withSecurityHeaders(res) {
  const out = new Response(res.body, res);
  out.headers.set('content-security-policy', CSP);
  out.headers.set('x-frame-options', 'DENY');
  out.headers.set('strict-transport-security', 'max-age=31536000');
  out.headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');
  for (const [k, v] of Object.entries(BASE_HEADERS)) out.headers.set(k, v);
  return out;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const reader = sameSecret(url.searchParams.get('k'), env.READ_TOKEN);

    if (url.pathname === '/api/state' && request.method === 'GET') {
      if (!reader) return json({ error: 'forbidden' }, 403);
      const state = await env.FUNKE.get('state', 'json');
      if (!state) return json({ error: 'empty' }, 404);
      return json({ ...state, version: env.VERSION || '1' });
    }

    if (url.pathname === '/api/push' && request.method === 'POST') {
      const auth = request.headers.get('authorization') || '';
      if (!sameSecret(auth.replace(/^Bearer /, ''), env.PUSH_TOKEN)) return json({ error: 'forbidden' }, 403);
      const body = await request.text();
      if (body.length > MAX_BODY) return json({ error: 'too large' }, 413);
      let state;
      try {
        state = JSON.parse(body);
      } catch {
        return json({ error: 'bad json' }, 400);
      }
      if (!state || typeof state !== 'object' || Array.isArray(state)) return json({ error: 'bad json' }, 400);
      await env.FUNKE.put('state', JSON.stringify({ ...state, pushedAt: Date.now() }));
      return json({ ok: true });
    }

    if (url.pathname === '/api/log' && request.method === 'POST') {
      if (!reader) return json({ error: 'forbidden' }, 403);
      console.log('dashboard:', (await request.text()).slice(0, 500));
      return new Response(null, { status: 204, headers: BASE_HEADERS });
    }

    if (url.pathname.startsWith('/api/')) return json({ error: 'not found' }, 404);
    if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'method not allowed' }, 405);
    return withSecurityHeaders(await env.ASSETS.fetch(request));
  },
};
