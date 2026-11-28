#!/usr/bin/env node
// Writes plan limits by hand — for the Claude desktop app, which does not run status lines.
//
//   node scripts/write-limits.js <5h-percent> <5h-reset-ISO> <week-percent> <week-reset-ISO>
//   node scripts/write-limits.js 27 2026-11-28T14:00:00Z 50 2026-11-30T05:00:00Z
//
// Use "-" for a window you do not have. See README › "Claude desktop app".
'use strict';

const { FILES, writeJson } = require('../lib/config');

const [p5, r5, p7, r7] = process.argv.slice(2);
const win = (pct, reset) => {
  const p = Number(pct);
  if (!Number.isFinite(p) || p < 0 || p > 100) return null;
  const t = Date.parse(reset);
  return { used_percentage: p, resets_at: Number.isFinite(t) ? Math.round(t / 1000) : null };
};
const five = win(p5, r5);
const week = win(p7, r7);
if (!five && !week) {
  console.error('usage: node scripts/write-limits.js 27 2026-11-28T14:00:00Z 50 2026-11-30T05:00:00Z');
  process.exit(1);
}
writeJson(FILES.limits, { rate_limits: { five_hour: five, seven_day: week }, writtenAt: Date.now() });
console.log(`ok: 5h ${five ? `${five.used_percentage} %` : '–'}, week ${week ? `${week.used_percentage} %` : '–'}`);
