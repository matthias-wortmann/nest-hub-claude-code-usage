'use strict';

// Funke on the Nest Hub: one screen — the mascot on the left, your two plan limits on the
// right. Everything animates locally in the Hub's browser; it costs no tokens.

const $ = id => document.getElementById(id);
const screen = $('screen');
const params = new URLSearchParams(location.search);
const isHub = params.has('hub') || /CrKey/.test(navigator.userAgent);
const key = params.get('k') || '';
const withKey = (p, extra = {}) => `${p}?${new URLSearchParams({ ...extra, ...(key ? { k: key } : {}), ...(params.has('demo') ? { demo: '1' } : {}) })}`;
const RING = 2 * Math.PI * 50;
const SILENT_MS = 10 * 60 * 1000; // cloud mode: computer quiet this long → "asleep"

$('mascot').innerHTML = window.Mascot.svg;
if (params.has('shot')) document.documentElement.classList.add('shot'); // screenshots: no transitions

let i18n = window.I18n.make(window.I18n.pick(params.get('lang')));
let version = null;
let state = null;
let lastTouch = 0;
let shift = { x: 0, y: 0 };
let bubble = { key: '', index: 0, at: 0, holdUntil: 0 };
let recordCelebrated = false;
const t = (k, v) => i18n.t(k, v);

function setLanguage(lang) {
  if (lang === i18n.lang) return;
  i18n = window.I18n.make(lang);
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-t]').forEach(el => (el.textContent = t(el.dataset.t)));
  bubble.key = '';
}
document.documentElement.lang = i18n.lang;
document.querySelectorAll('[data-t]').forEach(el => (el.textContent = t(el.dataset.t)));

const report = (type, detail) =>
  fetch(withKey('api/log'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type, detail }) }).catch(() => {});

// --- Formatting -------------------------------------------------------------------
const fmt = n => new Intl.NumberFormat(i18n.lang, { notation: 'compact', maximumFractionDigits: 1 }).format(n || 0);
const hhmm = ms => new Date(ms).toLocaleTimeString(i18n.lang, { hour: '2-digit', minute: '2-digit' });
function ago(ms) {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 1) return t('justNow');
  if (m < 60) return t('minAgo', { n: m });
  const h = Math.round(m / 60);
  return h < 24 ? t('hAgo', { n: h }) : t('dAgo', { n: Math.round(h / 24) });
}
function resetText(ms) {
  if (!ms) return '';
  const min = Math.max(0, Math.round((ms - Date.now()) / 60000));
  if (min < 60) return t('freeIn', { n: min });
  if (min < 12 * 60) return t('freeAt', { time: hhmm(ms) });
  return t('freeOn', { day: new Date(ms).toLocaleDateString(i18n.lang, { weekday: 'long' }), time: hhmm(ms) });
}

// --- Scale the 1024 × 600 design to the screen; drift a little against burn-in -------
function layout() {
  const s = Math.min(innerWidth / 1024, innerHeight / 600);
  screen.style.transform = `translate(${(innerWidth - 1024 * s) / 2 + shift.x}px, ${(innerHeight - 600 * s) / 2 + shift.y}px) scale(${s})`;
}
addEventListener('resize', layout);
setInterval(() => {
  shift = { x: Math.round(Math.random() * 12 - 6), y: Math.round(Math.random() * 8 - 4) };
  layout();
}, 120000);

// --- Clock + night dimming (a touch wakes it for 30 s) ----------------------------
function tick() {
  const d = new Date();
  $('time').textContent = hhmm(d);
  $('date').textContent = d.toLocaleDateString(i18n.lang, { weekday: 'long', day: 'numeric', month: 'long' });
  const h = d.getHours();
  screen.classList.toggle('night', (h >= 23 || h < 7) && Date.now() - lastTouch > 30000 && !params.has('demo'));
}
setInterval(tick, 1000);

// --- Mood + speech bubble -------------------------------------------------------------
function moodOf(s) {
  const forced = s && s.demo && params.get('mood');
  if (forced) return forced;
  if (!s) return 'sleeping';
  const since = s.lastActivity ? Date.now() - s.lastActivity : Infinity;
  const tired = s.limits && s.limits.fiveHour && s.limits.fiveHour.pct >= 80;
  if (since < 90 * 1000) return tired ? 'working tired' : 'working';
  if (tired) return 'tired';
  if (since > 45 * 60 * 1000) return 'sleeping';
  return 'idle';
}

const leftOf = w => Math.max(0, 100 - Math.round(w.pct));

function bubbleLines(s, mood) {
  if (!s) return [t('noComputer')];
  const h = new Date().getHours();
  const five = s.limits && s.limits.fiveHour;
  if (mood.includes('tired') && five) return [t('tiredLeft', { n: leftOf(five) }), t('tiredHold', { reset: resetText(five.resetsAt) })];
  if (mood.startsWith('working')) {
    const lines = [t('working')];
    if (s.currentProject) lines.push(t('project', { project: s.currentProject }));
    if (s.activeSessions > 1) lines.unshift(t('multi', { n: s.activeSessions }));
    return lines;
  }
  if (mood === 'sleeping') return [h >= 22 || h < 6 ? t('night') : t('zzz')];
  const greet = h < 11 ? t('morning') : h < 17 ? t('hello') : t('evening');
  return five ? [greet, t('left', { n: leftOf(five) })] : [greet, t('tapMe')];
}

function say(text, holdMs = 0) {
  const el = $('bubble');
  if (holdMs) bubble.holdUntil = Date.now() + holdMs;
  if (el.textContent === text) return;
  el.classList.add('swap');
  setTimeout(() => {
    el.textContent = text; // always text, never HTML
    el.classList.remove('swap');
  }, 300);
}

function rotateBubble(lines, k) {
  const now = Date.now();
  if (now < bubble.holdUntil || (k === bubble.key && now - bubble.at < 15000)) return;
  bubble.index = k === bubble.key ? (bubble.index + 1) % lines.length : 0;
  bubble.key = k;
  bubble.at = now;
  say(lines[bubble.index % lines.length]);
}

// --- Render ---------------------------------------------------------------------------
function ring(id, w) {
  const card = $(id);
  const pct = w ? Math.max(0, Math.min(100, w.pct)) : 0;
  card.querySelector('.val').style.strokeDashoffset = RING * (1 - pct / 100);
  card.querySelector('.pct').innerHTML = w ? `${Math.round(pct)}<small>%</small>` : '–';
  card.querySelector('.reset').textContent = w ? resetText(w.resetsAt) || ' ' : t('noData');
  card.classList.toggle('warn', !!w && pct >= 70 && pct < 90);
  card.classList.toggle('full', !!w && pct >= 90);
  card.classList.toggle('none', !w);
}

function render(s) {
  const mood = moodOf(s);
  const keep = ['night', 'boing', 'mood-party'].filter(c => screen.classList.contains(c));
  screen.className = [...mood.split(' ').map(m => `mood-${m}`), ...keep, ...(s ? [] : ['offline'])].join(' ');
  if (!s) {
    $('statusText').textContent = t('stOffline');
    return rotateBubble(bubbleLines(null, mood), 'offline');
  }
  const silent = s.pushedAt && Date.now() - s.pushedAt > SILENT_MS;
  $('statusText').textContent = silent
    ? t('stAsleep', { ago: ago(s.pushedAt) })
    : { working: t('stWorking'), 'working tired': t('stWorkingFull'), tired: t('stFull'), sleeping: t('stSleeping'), party: t('stWorking') }[mood] ||
      (s.lastActivity ? t('stPauseAgo', { ago: ago(s.lastActivity) }) : t('stPause'));

  const l = s.limits || {};
  ring('ring5', l.fiveHour);
  ring('ring7', l.sevenDay);
  const stale = l.updatedAt && Date.now() - l.updatedAt > 90 * 60000 ? t('limitsAge', { ago: ago(l.updatedAt) }) : '';
  // only formatted numbers go into this HTML
  $('today').innerHTML = t('today', { tokens: fmt(s.today.tokens), replies: Number(s.today.requests).toLocaleString(i18n.lang) }) + stale;

  if (mood === 'party') screen.classList.add('mood-party');
  const before = Math.max(0, ...(s.daily || []).slice(0, 6));
  if (!recordCelebrated && !s.demo && s.today.tokens > before && before > 0) {
    recordCelebrated = true;
    screen.classList.add('mood-party');
    say(t('record'), 8000);
    setTimeout(() => screen.classList.remove('mood-party'), 8000);
    return;
  }
  rotateBubble(bubbleLines(s, mood), mood);
}

// --- Touch ------------------------------------------------------------------------------
// Big targets, instant feedback on pointerup, no zoom, no context menu.
const PIXEL_HEART = '<svg viewBox="0 0 7 6"><path d="M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z"/></svg>';
let petCount = 0;
let reported = false;

function touched(what) {
  lastTouch = Date.now();
  screen.classList.remove('night');
  if (!reported && isHub) {
    reported = true;
    report('tap', what); // once per load: shows in the server log that touch arrives
  }
}

function pet() {
  touched('mascot');
  screen.classList.remove('boing');
  void screen.offsetWidth; // restart the animation
  screen.classList.add('boing');
  setTimeout(() => screen.classList.remove('boing'), 900);
  for (let i = 0; i < 3; i++) {
    const h = document.createElement('span');
    h.className = 'heart';
    h.innerHTML = PIXEL_HEART;
    h.style.left = `${130 + Math.random() * 110}px`;
    h.style.animationDelay = `${i * 0.15}s`;
    $('hearts').appendChild(h);
    setTimeout(() => h.remove(), 1800);
  }
  const pets = t('pets');
  say(pets[petCount++ % pets.length], 5000);
}

function explain(card) {
  touched('ring');
  card.classList.add('tapped');
  setTimeout(() => card.classList.remove('tapped'), 200);
  const l = (state && state.limits) || {};
  const five = card.dataset.kind === 'five';
  const w = five ? l.fiveHour : l.sevenDay;
  say(w ? t(five ? 'explainFive' : 'explainWeek', { pct: Math.round(w.pct), reset: resetText(w.resetsAt) }) : t('noDataBubble'), 7000);
}

$('buddy').addEventListener('pointerup', pet);
document.querySelectorAll('.ring-card').forEach(c => c.addEventListener('pointerup', () => explain(c)));
addEventListener('pointerdown', () => ((lastTouch = Date.now()), screen.classList.remove('night')), true);
addEventListener('pointerup', e => !e.target.closest('#buddy, .ring-card') && touched('screen'));
addEventListener('contextmenu', e => e.preventDefault());

// --- Data (every 5 s) ---------------------------------------------------------------------
async function poll() {
  try {
    const res = await fetch(withKey('api/state', isHub ? { hub: '1' } : {}), { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status);
    const s = await res.json();
    if (version && s.version !== version) return location.reload();
    version = s.version;
    if (!params.get('lang') && s.language && s.language !== 'auto') setLanguage(window.I18n.pick(s.language));
    // demo only: ?pct5=86&pct7=40 set the rings (screenshots)
    if (s.demo && s.limits) {
      if (params.has('pct5')) s.limits.fiveHour.pct = Number(params.get('pct5'));
      if (params.has('pct7')) s.limits.sevenDay.pct = Number(params.get('pct7'));
    }
    state = s;
  } catch {
    state = null;
  }
  render(state);
}

// --- On the Nest Hub: register with the Cast platform as a touch app -----------------------
// Without it the Hub swallows touches for its media controls and closes idle apps.
function joinCastSession() {
  if (!/CrKey/.test(navigator.userAgent)) return;
  const sdk = document.createElement('script');
  sdk.src = 'https://www.gstatic.com/cast/sdk/libs/caf_receiver/v3/cast_receiver_framework.js';
  sdk.onload = () => {
    try {
      const opts = new cast.framework.CastReceiverOptions();
      opts.disableIdleTimeout = true;
      opts.touchScreenOptimizedApp = true;
      opts.skipPlayersLoad = true;
      opts.statusText = 'Funke';
      cast.framework.CastReceiverContext.getInstance().start(opts);
      // the SDK lays <touch-controls> over the page — keep it out of the way, even if it comes later
      const hide = () => document.querySelectorAll('touch-controls').forEach(el => el.style.setProperty('display', 'none', 'important'));
      hide();
      new MutationObserver(hide).observe(document.body, { childList: true, subtree: true });
      report('cast-sdk', 'started');
    } catch (e) {
      report('cast-sdk', `error: ${e && e.message}`);
    }
  };
  sdk.onerror = () => report('cast-sdk', 'could not load');
  document.head.appendChild(sdk);
}

tick();
layout();
poll();
setInterval(poll, 5000);
joinCastSession();
