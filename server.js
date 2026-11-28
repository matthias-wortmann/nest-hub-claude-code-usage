#!/usr/bin/env node
// Funke — your Claude Code usage on a Google Nest Hub.
//
//   node server.js              serve the dashboard and keep it on your Nest Hub
//   node server.js --no-cast    only serve it (open the URL it prints in a browser)
//   node server.js --demo       made-up numbers, for trying it out and screenshots
//   node server.js --stop       release the Nest Hub and exit
//   node server.js --keep-awake keep the computer awake on mains power (macOS)
'use strict';

const crypto = require('crypto');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const config = require('./lib/config');
const cast = require('./lib/cast');
const { createUsageReader } = require('./lib/usage');
const { readLimits } = require('./lib/limits');

const args = process.argv.slice(2);
const DEMO = args.includes('--demo');
const settings = config.load();
const PORT = Number(process.env.PORT || settings.port);
const PUBLIC_DIR = path.join(__dirname, 'public');
const VERSION = String(Date.now());
const usage = createUsageReader();

const log = (...a) => console.log(new Date().toLocaleTimeString(), ...a);

function lanIp() {
  const nets = os.networkInterfaces();
  for (const name of ['en0', 'en1', 'eth0', 'wlan0', ...Object.keys(nets)]) {
    const hit = (nets[name] || []).find(a => a.family === 'IPv4' && !a.internal);
    if (hit) return hit.address;
  }
  return 'localhost';
}

// Constant-time comparison so response times do not leak the key
function sameSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !b) return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// --- State ---------------------------------------------------------------------
function demoState() {
  const now = Date.now();
  return {
    demo: true,
    today: { tokens: 2_840_000, output: 190_000, requests: 412, sessions: 4 },
    daily: [3.1e6, 2.2e6, 4.6e6, 0.9e6, 0, 2.5e6, 2.84e6],
    lastActivity: now - 20 * 1000,
    activeSessions: 2,
    currentProject: 'my-app',
    limits: { fiveHour: { pct: 42, resetsAt: now + 2.6 * 3600e3 }, sevenDay: { pct: 63, resetsAt: now + 2.3 * 86400e3 }, updatedAt: now },
  };
}

let snapshot = null;
function refresh() {
  if (DEMO) return void (snapshot = demoState());
  try {
    usage.refresh();
    snapshot = { ...usage.snapshot(), limits: readLimits(config.FILES.limits) };
    if (!settings.showProjectName) snapshot.currentProject = null;
  } catch (e) {
    log('Could not read usage:', e.message);
  }
}

// --- HTTP ------------------------------------------------------------------------
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://www.gstatic.com", // the Cast SDK, only loaded on the Nest Hub
  "connect-src 'self' https://www.gstatic.com ws://localhost:8008",
  "img-src 'self' data:",
  "style-src 'self' 'unsafe-inline'", // the Cast SDK injects styles
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');
const SECURITY_HEADERS = {
  'content-security-policy': CSP,
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
};

let lastHubPoll = 0;

function json(res, status, data) {
  res.writeHead(status, { ...SECURITY_HEADERS, 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(data));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const authorized = DEMO || sameSecret(url.searchParams.get('k'), settings.key);

  if (url.pathname === '/api/state' && req.method === 'GET') {
    if (!authorized) return json(res, 403, { error: 'forbidden' });
    if (url.searchParams.has('hub')) lastHubPoll = Date.now();
    return json(res, 200, { ...snapshot, version: VERSION, language: settings.language });
  }

  if (url.pathname === '/api/log' && req.method === 'POST') {
    if (!authorized) return json(res, 403, { error: 'forbidden' });
    let body = '';
    req.on('data', c => {
      body += c;
      if (body.length > 2000) req.destroy();
    });
    req.on('end', () => {
      try {
        const { type, detail } = JSON.parse(body);
        log(`Dashboard: ${String(type).slice(0, 40)} – ${String(detail).slice(0, 200).replace(/[\r\n]/g, ' ')}`);
      } catch {}
      res.writeHead(204, SECURITY_HEADERS).end();
    });
    return;
  }

  if (url.pathname.startsWith('/api/')) return json(res, 404, { error: 'not found' });
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'method not allowed' });

  const file = path.join(PUBLIC_DIR, url.pathname === '/' ? 'index.html' : path.normalize(decodeURIComponent(url.pathname)));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) return json(res, 404, { error: 'not found' });
  fs.readFile(file, (err, body) => {
    if (err) return json(res, 404, { error: 'not found' });
    res.writeHead(200, { ...SECURITY_HEADERS, 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : body);
  });
});

// --- Cloud (optional): push numbers so the Hub works while this computer sleeps ---------
let lastPushed = '';
let lastPushAt = 0;
async function push() {
  const cloud = config.loadCloud();
  if (!cloud || !snapshot || DEMO) return;
  const fingerprint = JSON.stringify(snapshot);
  // only on change, at most every 2 min, at least every 8 min as a heartbeat (≤ 720 KV writes/day)
  if (fingerprint === lastPushed && Date.now() - lastPushAt < 8 * 60 * 1000) return;
  try {
    const res = await fetch(`${cloud.url}/api/push`, {
      method: 'POST',
      headers: { authorization: `Bearer ${cloud.pushToken}`, 'content-type': 'application/json' },
      body: JSON.stringify({ ...snapshot, language: settings.language }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    lastPushed = fingerprint;
    lastPushAt = Date.now();
  } catch (e) {
    log('Upload to the cloud failed:', e.message);
  }
}

// --- Nest Hub ------------------------------------------------------------------------
async function findHub() {
  if (settings.hubHost) return { host: settings.hubHost, friendlyName: settings.hubName || settings.hubHost };
  const devices = await cast.discover();
  const want = (settings.hubName || '').toLowerCase();
  return (
    devices.find(d => want && (d.friendlyName || '').toLowerCase().includes(want)) ||
    devices.find(d => /nest hub/i.test(d.model || '')) ||
    devices[0] ||
    null
  );
}

function dashboardUrl() {
  const cloud = config.loadCloud();
  if (cloud) return `${cloud.url}/?hub=1&k=${encodeURIComponent(cloud.readToken)}`;
  return `http://${lanIp()}:${PORT}/?hub=1&k=${encodeURIComponent(settings.key)}${DEMO ? '&demo=1' : ''}`;
}

let hub = null;
let keeping = false;
let castedUrl = '';

// Keeps the dashboard on the Hub. Brings it back only when the Hub shows its home screen —
// music, video or another app are left alone.
async function keep() {
  if (keeping) return;
  keeping = true;
  try {
    if (!hub) {
      hub = await findHub();
      if (!hub) return log('No Nest Hub found — trying again in a minute.');
      log(`Nest Hub found: ${hub.friendlyName} (${hub.host})`);
    }
    const status = await cast.deviceStatus(hub.host);
    const app = (status.applications || [])[0];
    const ours = app && app.appId === cast.DASHCAST_APP_ID;
    const idle = !app || app.isIdleScreen;
    const url = dashboardUrl();
    if (ours && !castedUrl) castedUrl = url; // after a restart: what runs is ours
    const moved = ours && castedUrl !== url;
    const stale = ours && !config.loadCloud() && Date.now() - lastHubPoll > 90 * 1000;
    if (idle || moved || stale) {
      log(`Showing the dashboard on ${hub.friendlyName}${moved ? ' (new address)' : stale ? ' (page stopped answering)' : ''}`);
      await cast.castUrl(hub.host, url);
      castedUrl = url;
      lastHubPoll = Date.now();
    } else if (!ours) {
      log(`${hub.friendlyName} is busy with “${app.displayName}” — waiting.`);
    }
  } catch (e) {
    log('Cast error:', e.message || e.code || e.name);
    if (!settings.hubHost) hub = null; // discover again next time
  } finally {
    keeping = false;
  }
}

async function main() {
  if (args.includes('--stop')) {
    const h = await findHub();
    if (h) await cast.stopApp(h.host);
    return log(h ? `${h.friendlyName} released.` : 'No Nest Hub found.');
  }
  refresh();
  setInterval(refresh, 5000);
  push();
  setInterval(push, 2 * 60 * 1000);
  if (args.includes('--keep-awake') && process.platform === 'darwin') {
    // -s: only on mains power; ends with this process
    require('child_process').spawn('caffeinate', ['-s', '-w', String(process.pid)], { stdio: 'ignore' }).unref();
  }
  // With the cloud the Hub never talks to this computer → listen on localhost only
  const bind = process.env.BIND || (config.loadCloud() ? '127.0.0.1' : '0.0.0.0');
  server.listen(PORT, bind, () => {
    const local = `http://localhost:${PORT}/?k=${settings.key}${DEMO ? '&demo=1' : ''}`;
    log(`Funke is running${DEMO ? ' (demo)' : ''} — open ${DEMO ? `http://localhost:${PORT}/?demo=1` : local}`);
    if (config.loadCloud()) log(`Cloud mode: ${config.loadCloud().url}`);
    if (!args.includes('--no-cast')) {
      setTimeout(keep, 3000);
      setInterval(keep, 60 * 1000);
    }
  });
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
