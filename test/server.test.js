'use strict';

// Starts the real server (no casting) against a throw-away settings folder and probes it.
const test = require('node:test');
const assert = require('node:assert');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'funke-home-'));
const claude = fs.mkdtempSync(path.join(os.tmpdir(), 'funke-claude-'));
const PORT = 20000 + Math.floor(Math.random() * 20000);
const base = `http://127.0.0.1:${PORT}`;
let child;
let key;

test.before(async () => {
  child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js'), '--no-cast'], {
    env: { ...process.env, FUNKE_HOME: home, CLAUDE_CONFIG_DIR: claude, PORT: String(PORT), BIND: '127.0.0.1' },
    stdio: 'ignore',
  });
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(base);
      break;
    } catch {
      await new Promise(r => setTimeout(r, 100));
    }
  }
  key = JSON.parse(fs.readFileSync(path.join(home, 'config.json'), 'utf8')).key;
});
test.after(() => child.kill());

test('settings file is private and holds a random key', () => {
  assert.match(key, /^[\w-]{20,}$/);
  if (process.platform !== 'win32') assert.strictEqual(fs.statSync(path.join(home, 'config.json')).mode & 0o077, 0);
});

test('numbers need the key', async () => {
  assert.strictEqual((await fetch(`${base}/api/state`)).status, 403);
  assert.strictEqual((await fetch(`${base}/api/state?k=wrong`)).status, 403);
  assert.strictEqual((await fetch(`${base}/api/log`, { method: 'POST', body: '{}' })).status, 403);
  const ok = await fetch(`${base}/api/state?k=${encodeURIComponent(key)}`);
  assert.strictEqual(ok.status, 200);
  assert.ok('today' in (await ok.json()));
});

test('pages carry security headers; no path traversal; read-only', async () => {
  const res = await fetch(`${base}/`);
  assert.strictEqual(res.status, 200);
  assert.match(res.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.strictEqual(res.headers.get('referrer-policy'), 'no-referrer');
  for (const p of ['/../server.js', '/%2e%2e/server.js', '/..%2fserver.js', '/%2e%2e%2f%2e%2e%2fetc/passwd']) {
    assert.notStrictEqual((await fetch(base + p)).status, 200, p);
  }
  assert.strictEqual((await fetch(`${base}/index.html`, { method: 'PUT' })).status, 405);
});
