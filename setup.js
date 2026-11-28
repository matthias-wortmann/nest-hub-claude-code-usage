#!/usr/bin/env node
// Guided setup: language → Nest Hub → connect Claude Code → autostart. Safe to run again.
//
//   node setup.js
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const readline = require('readline/promises');
const { execFileSync } = require('child_process');
const config = require('./lib/config');
const cast = require('./lib/cast');
const { CLAUDE_DIR } = require('./lib/usage');

const ROOT = __dirname;
const NODE = process.execPath;
const STATUSLINE_CMD = `"${NODE}" "${path.join(ROOT, 'statusline.js')}"`;
const LABEL = 'io.github.funke.dashboard';

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = async (q, def = '') => ((await rl.question(`${q}${def ? ` [${def}]` : ''} `)).trim() || def);
const yes = async (q, def = true) => /^y/i.test(await ask(`${q} (y/n)`, def ? 'y' : 'n'));
const step = (n, title) => console.log(`\n\x1b[1m${n}. ${title}\x1b[0m`);

async function chooseLanguage(settings) {
  step(1, 'Language of the dashboard');
  const guess = (process.env.LANG || 'en').slice(0, 2);
  const lang = await ask('en, de, fr, es or auto (follows the device)?', settings.language !== 'auto' ? settings.language : ['en', 'de', 'fr', 'es'].includes(guess) ? guess : 'auto');
  config.save({ language: ['en', 'de', 'fr', 'es', 'auto'].includes(lang) ? lang : 'auto' });
}

async function chooseHub() {
  step(2, 'Find your Nest Hub');
  console.log('Searching the local network for Google Cast devices …');
  const devices = (await cast.discover(4000)).sort((a, b) => /nest hub/i.test(b.model) - /nest hub/i.test(a.model));
  devices.forEach((d, i) => console.log(`  ${i + 1}) ${d.friendlyName || '?'} — ${d.model || 'Cast device'} (${d.host})`));
  if (!devices.length) {
    console.log(process.platform === 'linux' ? '  Nothing found. Is avahi-browse installed (package avahi-utils)?' : '  Nothing found.');
    const host = await ask('Enter the IP address of your Nest Hub (Google Home app → device → settings → device information), or leave empty:');
    if (host) config.save({ hubHost: host, hubName: '' });
    return;
  }
  const pick = Number(await ask('Which one?', '1')) - 1;
  const d = devices[pick] || devices[0];
  config.save({ hubName: d.friendlyName || '', hubHost: '' });
  console.log(`  ✓ ${d.friendlyName}`);
}

// Claude Code calls the status line after every answer and hands it the plan limits.
// No password, no token: this is the documented status-line interface.
async function connectClaude() {
  step(3, 'Connect Claude Code');
  const file = path.join(CLAUDE_DIR, 'settings.json');
  let settings = {};
  try {
    settings = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    if (fs.existsSync(file)) return console.log(`  ✗ ${file} is not valid JSON — fix it, then run setup again.`);
  }
  const current = settings.statusLine && settings.statusLine.command;
  if (current && current.includes('statusline.js') && current.includes(ROOT)) return console.log('  ✓ already connected');
  console.log('Funke reads your token usage from the transcripts Claude Code keeps on this computer.');
  console.log('For your plan limits (5-hour window, week) it hooks into the Claude Code status line —');
  console.log('no password and no login token are involved.');
  if (current) console.log(`You already have a status line (${current}). Funke will keep showing it and only listen in.`);
  if (!(await yes(`Add Funke to ${file}?`))) return console.log('  skipped — the rings will show "no data yet".');
  if (fs.existsSync(file)) fs.copyFileSync(file, `${file}.funke-backup-${Date.now()}`);
  if (current) config.save({ chainStatusLine: current });
  settings.statusLine = { type: 'command', command: STATUSLINE_CMD };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(settings, null, 2)}\n`);
  console.log('  ✓ connected (a backup of your settings is next to the file)');
  console.log('  Note: the Claude desktop app does not run status lines — see README › "Claude desktop app".');
}

async function autostart() {
  step(4, 'Start automatically');
  if (process.platform === 'darwin') {
    if (!(await yes('Start Funke when you log in and keep it running?'))) return false;
    const awake = await yes('Keep the Mac awake while it is on mains power (so the Hub stays updated)?', false);
    const plist = path.join(os.homedir(), 'Library', 'LaunchAgents', `${LABEL}.plist`);
    const logFile = path.join(os.homedir(), 'Library', 'Logs', 'funke.log');
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    fs.writeFileSync(
      plist,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key><array><string>${esc(NODE)}</string><string>${esc(path.join(ROOT, 'server.js'))}</string>${awake ? '<string>--keep-awake</string>' : ''}</array>
  <key>WorkingDirectory</key><string>${esc(ROOT)}</string>
  <key>RunAtLoad</key><true/><key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>${esc(logFile)}</string><key>StandardErrorPath</key><string>${esc(logFile)}</string>
</dict></plist>\n`
    );
    const uid = process.getuid();
    try {
      execFileSync('launchctl', ['bootout', `gui/${uid}/${LABEL}`], { stdio: 'ignore' });
    } catch {}
    execFileSync('launchctl', ['bootstrap', `gui/${uid}`, plist]);
    console.log(`  ✓ running in the background — log: ${logFile}`);
    if (ROOT.includes(`${path.sep}Desktop${path.sep}`) || ROOT.includes(`${path.sep}Documents${path.sep}`)) {
      console.log('  If the log shows "Operation not permitted", macOS blocks background access to this folder —');
      console.log('  move the project, e.g. to ~/funke, and run setup again.');
    }
    return true;
  }
  if (process.platform === 'linux') {
    if (!(await yes('Install a systemd user service that starts Funke automatically?'))) return false;
    const dir = path.join(os.homedir(), '.config', 'systemd', 'user');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'funke.service'),
      `[Unit]\nDescription=Funke – Claude Code usage on a Nest Hub\nAfter=network-online.target\n\n[Service]\nExecStart="${NODE}" "${path.join(ROOT, 'server.js')}"\nWorkingDirectory=${ROOT}\nRestart=always\nRestartSec=10\nNoNewPrivileges=true\n\n[Install]\nWantedBy=default.target\n`
    );
    execFileSync('systemctl', ['--user', 'daemon-reload']);
    execFileSync('systemctl', ['--user', 'enable', '--now', 'funke.service']);
    console.log('  ✓ running — log: journalctl --user -u funke -f');
    return true;
  }
  console.log('  Autostart is only automated on macOS and Linux — start it with: node server.js');
  return false;
}

async function main() {
  const major = Number(process.versions.node.split('.')[0]);
  if (major < 18) throw new Error(`Node.js 18 or newer is required (you have ${process.versions.node}).`);
  console.log('\x1b[1mFunke — Claude Code usage on your Nest Hub\x1b[0m');
  config.ensureDir();
  const settings = config.load();
  await chooseLanguage(settings);
  await chooseHub();
  await connectClaude();
  const running = await autostart();
  console.log('\n\x1b[1mDone.\x1b[0m');
  if (!running) console.log('Start it with:  node server.js');
  console.log('Your Nest Hub shows Funke within a minute. Settings live in', config.DIR);
  console.log('Optional: keep it running while this computer sleeps → README › "Cloud mode".');
  rl.close();
}

main().catch(e => {
  console.error(`\n✗ ${e.message}`);
  rl.close();
  process.exit(1);
});
