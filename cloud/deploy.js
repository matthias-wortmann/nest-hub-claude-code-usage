#!/usr/bin/env node
// Sets up or updates cloud mode on Cloudflare (free plan).
//
//   node cloud/deploy.js            deploy (first run: creates storage + keys)
//   node cloud/deploy.js --rotate   deploy with new keys (the running server re-casts within a minute)
//
// Authentication, either:
//   a) a scoped API token in ~/.config/funke/cloudflare-token (recommended — see README), or
//   b) `npx wrangler@4 login` (broad permissions; log out afterwards with `npx wrangler@4 logout`)
'use strict';

const { execFileSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const config = require('../lib/config');

const DIR = __dirname;
const TOML = path.join(DIR, 'wrangler.toml');
const NPX = path.join(path.dirname(process.execPath), process.platform === 'win32' ? 'npx.cmd' : 'npx');

let apiToken = '';
try {
  apiToken = fs.readFileSync(config.FILES.cloudflareToken, 'utf8').trim();
  fs.chmodSync(config.FILES.cloudflareToken, 0o600);
} catch {}

const wrangler = (args, input) =>
  execFileSync(NPX, ['--yes', 'wrangler@4', ...args], {
    cwd: DIR,
    input,
    encoding: 'utf8',
    stdio: [input ? 'pipe' : 'ignore', 'pipe', 'pipe'],
    env: { ...process.env, PATH: `${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH}`, ...(apiToken ? { CLOUDFLARE_API_TOKEN: apiToken } : {}) },
  });

function main() {
  const cloud = config.readJson(config.FILES.cloud) || {};

  // 1. wrangler.toml + KV storage
  if (!fs.existsSync(TOML)) fs.copyFileSync(path.join(DIR, 'wrangler.example.toml'), TOML);
  let toml = fs.readFileSync(TOML, 'utf8');
  if (toml.includes('KV_ID_PLACEHOLDER')) {
    console.log('Creating KV storage …');
    const out = wrangler(['kv', 'namespace', 'create', 'FUNKE']);
    const id = (/"?id"?\s*[:=]\s*"([0-9a-f]{32})"/.exec(out) || [])[1];
    if (!id) throw new Error(`KV id not found in:\n${out}`);
    toml = toml.replace('KV_ID_PLACEHOLDER', id);
    fs.writeFileSync(TOML, toml);
  }

  // 2. keys: one to read (inside the Hub's URL), one to write (stays on this computer)
  const fresh = process.argv.includes('--rotate') || !cloud.readToken || !cloud.pushToken;
  if (fresh) {
    cloud.readToken = crypto.randomBytes(18).toString('base64url');
    cloud.pushToken = crypto.randomBytes(24).toString('base64url');
  }

  // 3. deploy (VERSION changes → the dashboard reloads itself)
  console.log(`Deploying … (${apiToken ? 'scoped API token' : 'wrangler login'})`);
  const out = wrangler(['deploy', '--var', `VERSION:${Date.now()}`]);
  const url = (/https:\/\/[a-z0-9.-]+\.workers\.dev/.exec(out) || [])[0];
  if (!url) throw new Error(`No workers.dev URL in the output — does your account have a workers.dev subdomain?\n${out}`);
  if (fresh) {
    wrangler(['secret', 'put', 'READ_TOKEN'], cloud.readToken); // via stdin, never on the command line
    wrangler(['secret', 'put', 'PUSH_TOKEN'], cloud.pushToken);
  }

  // 4. tell the local server (mode 600)
  config.writeJson(config.FILES.cloud, { ...cloud, url });
  console.log(`✓ ${url}\nThe running server switches the Nest Hub over within a minute.`);
}

try {
  main();
} catch (e) {
  const msg = String((e.stderr || '') + (e.stdout || '') || e.message).replace(/\x1b\[[0-9;]*m/g, '');
  console.error(`✗ ${msg.split('\n').filter(l => /ERROR|error|✘|No access|Authentication|subdomain/.test(l)).slice(0, 4).join('\n') || e.message}`);
  if (/workers\.dev subdomain/.test(msg)) console.error('→ Run `npx wrangler@4 deploy` once inside cloud/ and register a subdomain when asked.');
  process.exit(1);
}
