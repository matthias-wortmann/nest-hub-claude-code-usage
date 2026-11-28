// A minimal Google Cast sender without dependencies: Cast V2 over TLS (port 8009),
// CastMessage protobuf encoded by hand. It opens the public DashCast receiver on the
// device and tells it to load our page — the same route `catt cast_site` takes.
'use strict';

const tls = require('tls');
const { execFile } = require('child_process');

const DASHCAST_APP_ID = '84912283';
const NS = {
  connection: 'urn:x-cast:com.google.cast.tp.connection',
  heartbeat: 'urn:x-cast:com.google.cast.tp.heartbeat',
  receiver: 'urn:x-cast:com.google.cast.receiver',
  dashcast: 'urn:x-cast:com.madmod.dashcast', // the old es.offd.dashcast is ignored by today's receiver
};
const wait = ms => new Promise(r => setTimeout(r, ms));

// --- CastMessage protobuf: only six fields exist -------------------------------
function varint(n) {
  const out = [];
  while (n > 127) {
    out.push((n & 127) | 128);
    n >>>= 7;
  }
  out.push(n);
  return Buffer.from(out);
}
const strField = (no, s) => {
  const b = Buffer.from(s, 'utf8');
  return Buffer.concat([varint((no << 3) | 2), varint(b.length), b]);
};
const intField = (no, n) => Buffer.concat([varint(no << 3), varint(n)]);

function encode(source, dest, namespace, payload) {
  const body = Buffer.concat([
    intField(1, 0), // protocol_version CASTV2_1_0
    strField(2, source),
    strField(3, dest),
    strField(4, namespace),
    intField(5, 0), // payload_type STRING
    strField(6, JSON.stringify(payload)),
  ]);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(body.length);
  return Buffer.concat([len, body]);
}

function decode(buf) {
  const msg = {};
  let i = 0;
  const readVarint = () => {
    let n = 0;
    let shift = 0;
    let b;
    do {
      b = buf[i++];
      n |= (b & 127) << shift;
      shift += 7;
    } while (b & 128 && i < buf.length);
    return n >>> 0;
  };
  while (i < buf.length) {
    const tag = readVarint();
    const no = tag >> 3;
    if ((tag & 7) === 0) {
      readVarint();
      continue;
    }
    const len = readVarint();
    const s = buf.slice(i, i + len).toString('utf8');
    i += len;
    if (no === 2) msg.source = s;
    if (no === 3) msg.dest = s;
    if (no === 4) msg.namespace = s;
    if (no === 6) {
      try {
        msg.data = JSON.parse(s);
      } catch {
        msg.data = s;
      }
    }
  }
  return msg;
}

// --- Connection -------------------------------------------------------------------
class CastClient {
  constructor(host) {
    this.host = host;
    this.requestId = 1;
    this.waiters = new Map();
    this.listeners = [];
  }

  connect() {
    return new Promise((resolve, reject) => {
      // Cast devices present a self-signed certificate; the protocol has no other trust anchor.
      this.socket = tls.connect({ host: this.host, port: 8009, rejectUnauthorized: false }, () => {
        this.send('receiver-0', NS.connection, { type: 'CONNECT' });
        this.ping = setInterval(() => this.send('receiver-0', NS.heartbeat, { type: 'PING' }), 5000);
        resolve(this);
      });
      this.socket.setTimeout(20000, () => this.socket.destroy(new Error('Cast timeout')));
      let pending = Buffer.alloc(0);
      this.socket.on('data', chunk => {
        pending = Buffer.concat([pending, chunk]);
        while (pending.length >= 4) {
          const len = pending.readUInt32BE(0);
          if (len > 64 * 1024) return this.socket.destroy(new Error('Cast message too large'));
          if (pending.length < 4 + len) break;
          this.onMessage(decode(pending.slice(4, 4 + len)));
          pending = pending.slice(4 + len);
        }
      });
      this.socket.on('error', reject);
      this.socket.on('close', () => clearInterval(this.ping));
    });
  }

  onMessage(msg) {
    const d = msg.data || {};
    if (msg.namespace === NS.heartbeat && d.type === 'PING') return this.send(msg.source, NS.heartbeat, { type: 'PONG' });
    if (d.requestId && this.waiters.has(d.requestId)) {
      this.waiters.get(d.requestId)(d);
      this.waiters.delete(d.requestId);
    }
    this.listeners.forEach(fn => fn(msg));
  }

  send(dest, namespace, payload) {
    this.socket.write(encode('sender-0', dest, namespace, payload));
  }

  request(dest, namespace, payload, timeoutMs = 15000) {
    const requestId = this.requestId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters.delete(requestId);
        reject(new Error(`No answer to ${payload.type}`));
      }, timeoutMs);
      this.waiters.set(requestId, d => {
        clearTimeout(timer);
        resolve(d);
      });
      this.send(dest, namespace, { ...payload, requestId });
    });
  }

  status() {
    return this.request('receiver-0', NS.receiver, { type: 'GET_STATUS' }).then(d => d.status || {});
  }

  close() {
    clearInterval(this.ping);
    if (this.socket) this.socket.destroy();
  }
}

const runningApp = status => (status.applications || [])[0] || null;

async function withClient(host, fn) {
  const c = await new CastClient(host).connect();
  try {
    return await fn(c);
  } finally {
    c.close();
  }
}

// Loads `url` on the device. A running DashCast is restarted first: our page has
// replaced the receiver and no longer listens for new addresses.
function castUrl(host, url) {
  return withClient(host, async c => {
    let app = runningApp(await c.status());
    if (app && app.appId === DASHCAST_APP_ID) {
      await c.request('receiver-0', NS.receiver, { type: 'STOP', sessionId: app.sessionId });
      await wait(1500);
    }
    const res = await c.request('receiver-0', NS.receiver, { type: 'LAUNCH', appId: DASHCAST_APP_ID });
    app = runningApp(res.status || {});
    if (!app || app.appId !== DASHCAST_APP_ID) throw new Error('DashCast did not start');
    for (let i = 0; i < 20 && !/ready/i.test(app.statusText || ''); i++) {
      await wait(500);
      app = runningApp(await c.status()) || app;
    }
    c.send(app.transportId, NS.connection, { type: 'CONNECT' });
    // force: navigate the whole receiver to our page (an iframe would block http as mixed content
    // and keep the Cast SDK from registering the page as a touch app)
    c.send(app.transportId, NS.dashcast, { url, force: true, reload: false, reload_time: 0 });
    await wait(1500);
    return app;
  });
}

const deviceStatus = host => withClient(host, c => c.status());

function stopApp(host) {
  return withClient(host, async c => {
    const app = runningApp(await c.status());
    if (app && !app.isIdleScreen) await c.request('receiver-0', NS.receiver, { type: 'STOP', sessionId: app.sessionId });
  });
}

// --- Discovery (mDNS) --------------------------------------------------------------
// macOS: dns-sd (built in). Linux: avahi-browse (package avahi-utils).
function run(cmd, args, ms) {
  return new Promise(resolve => {
    let out = '';
    let child;
    try {
      child = execFile(cmd, args);
    } catch {
      return resolve('');
    }
    child.on('error', () => resolve(''));
    child.stdout.on('data', s => (out += s));
    child.on('close', () => resolve(out));
    setTimeout(() => child.kill(), ms);
  });
}

const unescape = s => (s || '').replace(/\\ /g, ' ').replace(/\\(\d{3})/g, (_, d) => String.fromCharCode(Number(d)));

async function discoverMac(ms) {
  const browse = await run('dns-sd', ['-B', '_googlecast._tcp', 'local.'], ms);
  const names = [...new Set([...browse.matchAll(/_googlecast\._tcp\.\s+(\S+)/g)].map(m => m[1]))];
  const devices = [];
  for (const name of names) {
    const out = await run('dns-sd', ['-L', name, '_googlecast._tcp', 'local.'], 1500);
    const host = /reached at (\S+?)\.?:(\d+)/.exec(out);
    const fn = /fn=(.*?)(?= \w+=|$)/m.exec(out);
    const md = /md=(.*?)(?= \w+=|$)/m.exec(out);
    if (host) devices.push({ host: host[1], friendlyName: unescape(fn && fn[1]), model: unescape(md && md[1]) });
  }
  return devices;
}

async function discoverLinux(ms) {
  const out = await run('avahi-browse', ['-rpt', '_googlecast._tcp'], ms);
  const devices = [];
  for (const line of out.split('\n')) {
    const f = line.split(';');
    if (f[0] !== '=' || f[2] !== 'IPv4') continue;
    const txt = f[9] || '';
    const fn = /"fn=([^"]*)"/.exec(txt);
    const md = /"md=([^"]*)"/.exec(txt);
    devices.push({ host: f[7], friendlyName: unescape(fn && fn[1]), model: unescape(md && md[1]) });
  }
  return devices.filter((d, i, a) => a.findIndex(x => x.host === d.host) === i);
}

function discover(ms = 3000) {
  return process.platform === 'darwin' ? discoverMac(ms) : discoverLinux(ms);
}

module.exports = { castUrl, deviceStatus, stopApp, discover, CastClient, encode, decode, NS, DASHCAST_APP_ID };
