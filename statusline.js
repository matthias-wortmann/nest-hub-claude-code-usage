#!/usr/bin/env node
// Claude Code status line. Claude Code pipes a JSON object to it after every answer; for
// Pro/Max subscribers it contains `rate_limits` (5-hour window and week). We store just
// that object in ~/.config/funke/limits.json for the dashboard and print a short line.
// No credentials are involved — this is the documented status-line interface.
//
// setup.js adds it to ~/.claude/settings.json:
//   "statusLine": { "type": "command", "command": "node \"<repo>/statusline.js\"" }
'use strict';

const { spawnSync } = require('child_process');
const { FILES, writeJson, readJson } = require('./lib/config');

let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', c => {
  input += c;
  if (input.length > 1e6) process.exit(0); // not a status-line payload
});
process.stdin.on('end', () => {
  let d = {};
  try {
    d = JSON.parse(input);
  } catch {}
  const rl = d.rate_limits;
  if (rl && typeof rl === 'object') {
    const pick = w => w && { used_percentage: Number(w.used_percentage), resets_at: Number(w.resets_at) || null };
    try {
      writeJson(FILES.limits, { rate_limits: { five_hour: pick(rl.five_hour), seven_day: pick(rl.seven_day) }, writtenAt: Date.now() });
    } catch {}
  }
  // You had a status line before setup? It keeps running — Funke only listens in.
  const { chainStatusLine } = readJson(FILES.config) || {};
  if (chainStatusLine) {
    const r = spawnSync(process.platform === 'win32' ? 'cmd' : '/bin/sh', [process.platform === 'win32' ? '/c' : '-c', chainStatusLine], {
      input,
      encoding: 'utf8',
      timeout: 5000,
    });
    process.stdout.write(r.stdout || '');
    return;
  }
  const parts = [];
  if (d.model && d.model.display_name) parts.push(String(d.model.display_name));
  const pct = w => (w && Number.isFinite(Number(w.used_percentage)) ? Math.round(w.used_percentage) : null);
  if (rl && pct(rl.five_hour) != null) parts.push(`5h ${pct(rl.five_hour)}%`);
  if (rl && pct(rl.seven_day) != null) parts.push(`7d ${pct(rl.seven_day)}%`);
  if (d.context_window && Number.isFinite(Number(d.context_window.used_percentage))) parts.push(`ctx ${Math.round(d.context_window.used_percentage)}%`);
  process.stdout.write(parts.join(' · '));
});
