// Reads the transcripts Claude Code already writes (~/.claude/projects/**/*.jsonl)
// incrementally and turns their `usage` fields into numbers. Only numbers are kept —
// never prompts, code or file contents.
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const CLAUDE_DIR = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const HOUR = 3600 * 1000;
const KEEP_MS = 8 * 24 * HOUR; // one week plus margin

function createUsageReader(projectsDir = path.join(CLAUDE_DIR, 'projects')) {
  const files = new Map(); // path -> { offset, rest }
  const seen = new Set(); // message.id:requestId — streaming writes one answer several times
  let records = [];

  function listJsonl(dir, out = []) {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return out;
    }
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) listJsonl(p, out);
      else if (e.name.endsWith('.jsonl')) out.push(p);
    }
    return out;
  }

  // "/Users/me/code/my-app/.claude/worktrees/x" -> "my-app"
  function projectName(file, cwd) {
    if (cwd) {
      if (cwd === os.homedir()) return '~';
      const parts = cwd.split('/.claude/worktrees/')[0].split(/[\\/]/);
      return parts[parts.length - 1] || '~';
    }
    return path.relative(projectsDir, file).split(path.sep)[0].split('-').pop();
  }

  function ingestLine(line, file = '') {
    if (!line.includes('"usage"')) return;
    let d;
    try {
      d = JSON.parse(line);
    } catch {
      return;
    }
    const m = d.message;
    if (d.type !== 'assistant' || !m || !m.usage || m.model === '<synthetic>') return;
    const key = `${m.id || ''}:${d.requestId || ''}`;
    if (key !== ':' && seen.has(key)) return;
    seen.add(key);
    const t = Date.parse(d.timestamp);
    if (!t || Date.now() - t > KEEP_MS) return;
    const u = m.usage;
    records.push({
      t,
      model: m.model || 'unknown',
      inp: u.input_tokens || 0,
      out: u.output_tokens || 0,
      cw: u.cache_creation_input_tokens || 0,
      session: d.sessionId,
      sidechain: !!d.isSidechain || file.includes(`${path.sep}subagents${path.sep}`),
      project: projectName(file, d.cwd),
    });
  }

  function refresh() {
    const cutoff = Date.now() - KEEP_MS;
    for (const file of listJsonl(projectsDir)) {
      let st;
      try {
        st = fs.statSync(file);
      } catch {
        continue;
      }
      if (st.mtimeMs < cutoff) continue;
      const state = files.get(file) || { offset: 0, rest: '' };
      if (st.size < state.offset) Object.assign(state, { offset: 0, rest: '' }); // rewritten
      if (st.size > state.offset) {
        const fd = fs.openSync(file, 'r');
        try {
          const len = st.size - state.offset;
          const buf = Buffer.alloc(len);
          fs.readSync(fd, buf, 0, len, state.offset);
          state.offset = st.size;
          const lines = (state.rest + buf.toString('utf8')).split('\n');
          state.rest = lines.pop(); // maybe half a line
          for (const l of lines) ingestLine(l, file);
        } finally {
          fs.closeSync(fd);
        }
      }
      files.set(file, state);
    }
    records = records.filter(r => r.t >= cutoff);
  }

  // Tokens = input + output + cache writes (cache reads would dwarf everything else)
  const tokensOf = r => r.inp + r.out + r.cw;
  const sum = list =>
    list.reduce((a, r) => ((a.tokens += tokensOf(r)), (a.output += r.out), (a.requests += 1), a), { tokens: 0, output: 0, requests: 0 });

  function snapshot(now = Date.now()) {
    const midnight = new Date(now);
    midnight.setHours(0, 0, 0, 0);
    const m0 = midnight.getTime();
    const today = records.filter(r => r.t >= m0);
    const daily = [];
    for (let i = 6; i >= 0; i--) {
      const from = m0 - i * 24 * HOUR;
      daily.push(sum(records.filter(r => r.t >= from && r.t < from + 24 * HOUR)).tokens);
    }
    const latest = records.reduce((a, r) => (!a || r.t > a.t ? r : a), null);
    const recent = records.filter(r => r.t >= now - 10 * 60 * 1000 && !r.sidechain);
    return {
      today: { ...sum(today), sessions: new Set(today.map(r => r.session)).size },
      daily,
      lastActivity: latest ? latest.t : null,
      activeSessions: new Set(recent.map(r => r.session)).size,
      currentProject: latest ? latest.project : null,
    };
  }

  return { refresh, snapshot, ingestLine };
}

module.exports = { createUsageReader, CLAUDE_DIR };
