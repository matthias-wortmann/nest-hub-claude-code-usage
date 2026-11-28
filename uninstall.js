#!/usr/bin/env node
// Removes what setup.js added: autostart, the status-line hook (your previous one comes back)
// and, if you want, your settings. Releases the Nest Hub.
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const readline = require('readline/promises');
const { execFileSync } = require('child_process');
const config = require('./lib/config');
const cast = require('./lib/cast');
const { CLAUDE_DIR } = require('./lib/usage');

const LABEL = 'io.github.funke.dashboard';
const quiet = fn => {
  try {
    fn();
  } catch {}
};

async function main() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const settings = config.load();

  if (process.platform === 'darwin') {
    quiet(() => execFileSync('launchctl', ['bootout', `gui/${process.getuid()}/${LABEL}`], { stdio: 'ignore' }));
    quiet(() => fs.unlinkSync(path.join(os.homedir(), 'Library', 'LaunchAgents', `${LABEL}.plist`)));
  } else if (process.platform === 'linux') {
    quiet(() => execFileSync('systemctl', ['--user', 'disable', '--now', 'funke.service'], { stdio: 'ignore' }));
    quiet(() => fs.unlinkSync(path.join(os.homedir(), '.config', 'systemd', 'user', 'funke.service')));
  }
  console.log('✓ autostart removed');

  const file = path.join(CLAUDE_DIR, 'settings.json');
  quiet(() => {
    const s = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (s.statusLine && String(s.statusLine.command).includes(path.join(__dirname, 'statusline.js'))) {
      if (settings.chainStatusLine) s.statusLine = { type: 'command', command: settings.chainStatusLine };
      else delete s.statusLine;
      fs.writeFileSync(file, `${JSON.stringify(s, null, 2)}\n`);
      console.log('✓ Claude Code status line restored');
    }
  });

  try {
    const hub = settings.hubHost
      ? { host: settings.hubHost }
      : (await cast.discover(2500)).find(d => settings.hubName && (d.friendlyName || '').includes(settings.hubName));
    if (hub) {
      await cast.stopApp(hub.host);
      console.log('✓ Nest Hub released');
    }
  } catch {}

  if (/^y/i.test(await rl.question(`Delete your settings and keys in ${config.DIR}? (y/n) [n] `))) {
    fs.rmSync(config.DIR, { recursive: true, force: true });
    console.log('✓ settings deleted');
  }
  console.log('Cloud mode: delete the Worker with `npx wrangler@4 delete funke` (in cloud/) if you set it up.');
  rl.close();
}

main();
