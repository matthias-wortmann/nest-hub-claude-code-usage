#!/usr/bin/env node
// Renders the README screenshots with headless Chrome — no extra packages.
//
//   node server.js --demo --no-cast &        (in another terminal)
//   node scripts/screenshots.js [--port=8787] [--chrome=/path/to/chrome]
//
// Writes docs/screenshots/*.png: one dashboard per mood/language plus two composed images
// (hero.png: the dashboard inside a Nest Hub, moods.png: four moods side by side).
'use strict';

const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const arg = (name, fallback) => (process.argv.find(a => a.startsWith(`--${name}=`)) || '').split('=')[1] || fallback;
const PORT = arg('port', process.env.PORT || '8787');
const CHROME =
  arg('chrome') ||
  [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].find(p => fs.existsSync(p));
if (!CHROME) throw new Error('Chrome/Chromium not found — pass --chrome=/path/to/chrome');

const OUT = path.join(__dirname, '..', 'docs', 'screenshots');
fs.mkdirSync(OUT, { recursive: true });

function shoot(url, file, width, height) {
  execFileSync(CHROME, [
    '--headless=new',
    '--hide-scrollbars',
    '--force-device-scale-factor=2',
    `--window-size=${width},${height}`,
    '--virtual-time-budget=6000',
    `--screenshot=${file}`,
    url,
  ], { stdio: 'ignore' });
  console.log('✓', path.relative(process.cwd(), file));
}

const base = `http://localhost:${PORT}/?demo=1&shot=1`;
const SHOTS = [
  { name: 'idle-en', q: 'mood=idle&lang=en', label: 'Waiting' },
  { name: 'working-de', q: 'mood=working&lang=de', label: 'Working' },
  { name: 'sleeping-fr', q: 'mood=sleeping&lang=fr', label: 'Sleeping' },
  { name: 'tired-es', q: 'mood=tired&lang=es&pct5=86', label: 'Almost full' },
];
for (const s of SHOTS) shoot(`${base}&${s.q}`, path.join(OUT, `${s.name}.png`), 1024, 600);

// --- composed images ------------------------------------------------------------------
const img = n => `file://${path.join(OUT, `${n}.png`)}`;
const page = body => `<!doctype html><meta charset="utf-8"><style>
  *{box-sizing:border-box;margin:0}
  html,body{min-height:100%}
  body{font-family:-apple-system,'Segoe UI',Roboto,sans-serif;background-attachment:fixed;background:radial-gradient(circle at 30% 20%,#fff4e8 0%,#f1e4d6 45%,#e3d3c3 100%);}
  .hub{position:relative;width:1180px;margin:0 auto}
  .base{position:absolute;left:50%;bottom:-36px;width:620px;height:250px;margin-left:-310px;border-radius:120px 120px 60px 60px;
        background:radial-gradient(circle,#cfc8c0 1.2px,transparent 1.3px) 0 0/7px 7px,#bcb4ab;box-shadow:0 30px 60px rgba(70,45,25,.25)}
  .bezel{position:relative;background:#fbfaf8;border-radius:34px;padding:36px;box-shadow:0 2px 0 #fff inset,0 40px 80px rgba(70,45,25,.28),0 8px 18px rgba(70,45,25,.18)}
  .bezel img{display:block;width:100%;border-radius:10px}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:56px 48px;padding:70px 80px}
  .tile{background:#fbfaf8;border-radius:22px;padding:16px;box-shadow:0 24px 50px rgba(70,45,25,.22)}
  .tile img{display:block;width:100%;border-radius:8px}
  .tile p{margin:14px 6px 2px;font-size:22px;color:#5a4636;font-weight:600}
</style>${body}`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'funke-shots-'));
fs.writeFileSync(path.join(tmp, 'hero.html'), page(`<div style="padding:90px 0 110px"><div class="hub"><div class="base"></div><div class="bezel"><img src="${img('idle-en')}"></div></div></div>`));
fs.writeFileSync(
  path.join(tmp, 'moods.html'),
  page(`<div class="grid">${SHOTS.map(s => `<div class="tile"><img src="${img(s.name)}"><p>${s.label}</p></div>`).join('')}</div>`)
);
shoot(`file://${path.join(tmp, 'hero.html')}`, path.join(OUT, 'hero.png'), 1400, 1000);
shoot(`file://${path.join(tmp, 'moods.html')}`, path.join(OUT, 'moods.png'), 1400, 960);
// social preview for links (GitHub, X, LinkedIn …): 1280 × 640
fs.writeFileSync(
  path.join(tmp, 'social.html'),
  page(`<div style="display:flex;align-items:center;gap:44px;height:640px;padding:0 56px">
    <div style="flex:0 0 430px"><div style="font-size:84px;font-weight:800;color:#3b2417;letter-spacing:-2px">Funke</div>
    <div style="font-size:34px;line-height:1.25;color:#5a4636;margin-top:10px">Your Claude&nbsp;Code limits on a Google&nbsp;Nest&nbsp;Hub — with a pixel crab.</div>
    <div style="font-size:22px;color:#8a6d58;margin-top:26px;white-space:nowrap">Open source · no dependencies · 4 languages</div></div>
    <div class="tile" style="flex:1"><img src="${img('idle-en')}"></div></div>`)
);
shoot(`file://${path.join(tmp, 'social.html')}`, path.join(OUT, 'social-preview.png'), 1280, 640);
fs.rmSync(tmp, { recursive: true, force: true });
