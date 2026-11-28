// Plan limits (5-hour window, week) as Claude Code hands them to its status line:
//   { rate_limits: { five_hour: { used_percentage, resets_at }, seven_day: { … } } }
// resets_at is in epoch seconds. statusline.js stores that object in limits.json.
'use strict';

const fs = require('fs');

function parseWindow(w, now) {
  if (!w) return null;
  const pct = Number(w.used_percentage ?? w.utilization);
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) return null;
  let resetsAt = w.resets_at ?? null;
  if (typeof resetsAt === 'string') resetsAt = Date.parse(resetsAt);
  if (typeof resetsAt === 'number' && resetsAt < 1e12) resetsAt *= 1000; // seconds → ms
  if (!Number.isFinite(resetsAt)) resetsAt = null;
  if (resetsAt && resetsAt < now) return null; // window already over
  return { pct, resetsAt };
}

function readLimits(file, now = Date.now()) {
  let d;
  try {
    d = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
  const rl = (d && d.rate_limits) || {};
  const updatedAt = Number(d.writtenAt) || null;
  let fiveHour = parseWindow(rl.five_hour, now);
  // older than 6 h: that 5-hour window is certainly over
  if (fiveHour && updatedAt && now - updatedAt > 6 * 3600 * 1000) fiveHour = null;
  const sevenDay = parseWindow(rl.seven_day, now);
  return fiveHour || sevenDay ? { fiveHour, sevenDay, updatedAt } : null;
}

module.exports = { readLimits, parseWindow };
