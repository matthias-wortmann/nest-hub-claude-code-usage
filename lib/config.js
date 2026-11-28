// Settings and state live outside the repository, readable only by you:
//   ~/.config/funke/config.json     your settings (written by setup.js)
//   ~/.config/funke/limits.json     plan limits written by the Claude Code status line
//   ~/.config/funke/cloud.json      Cloudflare URL + keys (optional, written by cloud/deploy.js)
// Override the folder with FUNKE_HOME.
'use strict';

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const DIR = process.env.FUNKE_HOME || path.join(os.homedir(), '.config', 'funke');
const FILES = {
  config: path.join(DIR, 'config.json'),
  limits: path.join(DIR, 'limits.json'),
  cloud: path.join(DIR, 'cloud.json'),
  cloudflareToken: path.join(DIR, 'cloudflare-token'),
};

const DEFAULTS = {
  port: 8787,
  language: 'auto', // auto | en | de | fr | es
  hubName: '', // part of the device name, e.g. "Office"
  hubHost: '', // fixed address instead of discovery
  showProjectName: true, // the speech bubble may name the project you work on
};

function ensureDir() {
  fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

// Atomic write, mode 600 (secrets live in these files)
function writeJson(file, data) {
  ensureDir();
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, file);
}

function load() {
  const saved = readJson(FILES.config) || {};
  const config = { ...DEFAULTS, ...saved };
  // Key the dashboard needs to read your numbers, also on the local network
  if (!config.key) {
    config.key = crypto.randomBytes(18).toString('base64url');
    writeJson(FILES.config, { ...saved, key: config.key });
  }
  return config;
}

function save(partial) {
  writeJson(FILES.config, { ...(readJson(FILES.config) || {}), ...partial });
}

function loadCloud() {
  const c = readJson(FILES.cloud);
  return c && c.url && c.readToken && c.pushToken ? c : null;
}

module.exports = { DIR, FILES, DEFAULTS, load, save, loadCloud, readJson, writeJson, ensureDir };
