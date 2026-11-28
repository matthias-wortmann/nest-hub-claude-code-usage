// The Cloudflare Worker with an in-memory KV — no Cloudflare account needed.
import test from 'node:test';
import assert from 'node:assert';
import worker, { sameSecret } from '../cloud/worker.js';

const store = new Map();
const env = {
  READ_TOKEN: 'read-key-123',
  PUSH_TOKEN: 'push-key-456',
  VERSION: '7',
  FUNKE: { get: async (k, t) => (store.has(k) ? (t === 'json' ? JSON.parse(store.get(k)) : store.get(k)) : null), put: async (k, v) => store.set(k, v) },
  ASSETS: { fetch: async () => new Response('<html>', { headers: { 'content-type': 'text/html' } }) },
};
const call = (path, init) => worker.fetch(new Request(`https://funke.example.workers.dev${path}`, init), env);

test('sameSecret', () => {
  assert.ok(sameSecret('abc', 'abc'));
  assert.ok(!sameSecret('abc', 'abd'));
  assert.ok(!sameSecret('ab', 'abc'));
  assert.ok(!sameSecret(null, 'abc'));
  assert.ok(!sameSecret('', ''));
});

test('everything under /api needs the right key', async () => {
  assert.strictEqual((await call('/api/state')).status, 403);
  assert.strictEqual((await call('/api/state?k=push-key-456')).status, 403); // the push key cannot read
  assert.strictEqual((await call('/api/push', { method: 'POST', body: '{}' })).status, 403);
  assert.strictEqual((await call('/api/push', { method: 'POST', headers: { authorization: 'Bearer read-key-123' }, body: '{}' })).status, 403);
  assert.strictEqual((await call('/api/log', { method: 'POST', body: 'x' })).status, 403);
});

test('push then read', async () => {
  const push = await call('/api/push', { method: 'POST', headers: { authorization: 'Bearer push-key-456' }, body: JSON.stringify({ today: { tokens: 5 } }) });
  assert.strictEqual(push.status, 200);
  const res = await call('/api/state?k=read-key-123');
  const body = await res.json();
  assert.strictEqual(body.today.tokens, 5);
  assert.strictEqual(body.version, '7');
  assert.ok(body.pushedAt > 0);
});

test('rejects bad payloads and oversized pushes', async () => {
  const auth = { authorization: 'Bearer push-key-456' };
  assert.strictEqual((await call('/api/push', { method: 'POST', headers: auth, body: 'nope' })).status, 400);
  assert.strictEqual((await call('/api/push', { method: 'POST', headers: auth, body: '[1]' })).status, 400);
  assert.strictEqual((await call('/api/push', { method: 'POST', headers: auth, body: 'x'.repeat(70000) })).status, 413);
});

test('pages get security headers', async () => {
  const res = await call('/');
  assert.match(res.headers.get('content-security-policy'), /default-src 'self'/);
  assert.strictEqual(res.headers.get('x-frame-options'), 'DENY');
  assert.strictEqual(res.headers.get('referrer-policy'), 'no-referrer');
  assert.strictEqual((await call('/', { method: 'POST' })).status, 405);
});
