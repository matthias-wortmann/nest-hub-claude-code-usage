'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createUsageReader } = require('../lib/usage');
const { encode, decode } = require('../lib/cast');
const { readLimits } = require('../lib/limits');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'funke-test-'));
const line = (o) => JSON.stringify(o);
const answer = (id, req, usage, extra = {}) =>
  line({ type: 'assistant', requestId: req, sessionId: 's1', timestamp: new Date().toISOString(), cwd: '/home/me/code/my-app', message: { id, model: 'claude-x', usage }, ...extra });

test('usage: counts each answer once, skips synthetic and user lines, never keeps text', () => {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, 'p1'));
  fs.writeFileSync(
    path.join(dir, 'p1', 'a.jsonl'),
    [
      answer('m1', 'r1', { input_tokens: 10, output_tokens: 5, cache_creation_input_tokens: 100, cache_read_input_tokens: 9999 }),
      answer('m1', 'r1', { input_tokens: 10, output_tokens: 5, cache_creation_input_tokens: 100 }), // streamed duplicate
      line({ type: 'assistant', message: { id: 'm2', model: '<synthetic>', usage: { input_tokens: 1 } }, timestamp: new Date().toISOString() }),
      line({ type: 'user', message: { content: 'secret prompt' }, timestamp: new Date().toISOString() }),
      'not json',
    ].join('\n') + '\n'
  );
  const r = createUsageReader(dir);
  r.refresh();
  const s = r.snapshot();
  assert.strictEqual(s.today.tokens, 115); // cache reads are excluded
  assert.strictEqual(s.today.requests, 1);
  assert.strictEqual(s.currentProject, 'my-app');
  assert.ok(!JSON.stringify(s).includes('secret'));
});

test('usage: reads appended lines incrementally, also half-written ones', () => {
  const dir = tmp();
  const f = path.join(dir, 'b.jsonl');
  const full = answer('m9', 'r9', { input_tokens: 1, output_tokens: 1 }) + '\n';
  fs.writeFileSync(f, full.slice(0, 20));
  const r = createUsageReader(dir);
  r.refresh();
  assert.strictEqual(r.snapshot().today.requests, 0);
  fs.appendFileSync(f, full.slice(20));
  r.refresh();
  assert.strictEqual(r.snapshot().today.requests, 1);
});

test('cast: CastMessage encode/decode round trip', () => {
  const buf = encode('sender-0', 'receiver-0', 'urn:x-cast:test', { type: 'PING', n: 300 });
  assert.strictEqual(buf.readUInt32BE(0), buf.length - 4);
  const msg = decode(buf.slice(4));
  assert.deepStrictEqual(msg, { source: 'sender-0', dest: 'receiver-0', namespace: 'urn:x-cast:test', data: { type: 'PING', n: 300 } });
});

test('limits: seconds → ms, drops expired windows and nonsense', () => {
  const dir = tmp();
  const f = path.join(dir, 'limits.json');
  const now = Date.now();
  fs.writeFileSync(f, line({ rate_limits: { five_hour: { used_percentage: 42.5, resets_at: Math.round(now / 1000) + 3600 }, seven_day: { used_percentage: 120 } }, writtenAt: now }));
  const l = readLimits(f, now);
  assert.strictEqual(l.fiveHour.pct, 42.5);
  assert.ok(Math.abs(l.fiveHour.resetsAt - (now + 3600e3)) < 1000);
  assert.strictEqual(l.sevenDay, null);
  fs.writeFileSync(f, line({ rate_limits: { five_hour: { used_percentage: 10, resets_at: Math.round(now / 1000) - 10 } } }));
  assert.strictEqual(readLimits(f, now), null);
  assert.strictEqual(readLimits(path.join(dir, 'missing.json')), null);
});
