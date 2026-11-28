<div align="center">

# Funke — Claude Code usage on your Google Nest Hub

**A cute 3D crab on your Nest Hub that shows your Claude Code plan limits — the 5-hour
window and the week — and reacts to what Claude is doing right now.**

[![CI](https://github.com/matthias-wortmann/nest-hub-claude-code-usage/actions/workflows/ci.yml/badge.svg)](https://github.com/matthias-wortmann/nest-hub-claude-code-usage/actions/workflows/ci.yml)
![Zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
![Node 18+](https://img.shields.io/badge/node-%E2%89%A518-blue)
[![MIT](https://img.shields.io/badge/license-MIT-orange)](LICENSE)

**English** · [Deutsch](README.de.md)

<img src="docs/screenshots/hero.png" alt="Funke, a glossy 3D crab with eyes on stalks, next to two rings showing 42 % of the 5-hour limit and 63 % of the weekly limit on a Google Nest Hub" width="760">

</div>

## Why

You are deep in a Claude Code session and wonder: *how much of my 5-hour window is left?*
Funke answers at a glance from your desk — on the Nest Hub you already own. No app to open,
no terminal to check.

## Features

- **Your real plan limits** — 5-hour window and week, in percent, with the time they reset.
- **A 3D crab with moods** — Funke types on a tiny laptop while Claude works, sleeps when you are away, sweats
  when you are close to the limit and cheers on record days.
- **Touch** — tap Funke and it jumps; tap a ring and it explains it.
- **4 languages** — English, Deutsch, Français, Español (follows your settings, easy to extend).
- **Private and secure** — reads only numbers, never prompts or code; no password, no login
  token; every request needs a key ([details](SECURITY.md)).
- **Zero dependencies** — plain Node.js; talks to the Nest Hub with a built-in Cast client.
- **Costs no tokens** — the animation runs on the Hub; nothing is sent to Claude.
- **Optional cloud mode** — keeps the Hub updated while your computer sleeps (free Cloudflare plan).

<img src="docs/screenshots/moods.png" alt="Four moods of the crab: waiting (English), typing on a laptop (German), sleeping (French), almost full and sweating (Spanish)" width="760">

## What you need

- A **Google Nest Hub** (or Nest Hub Max, or any Chromecast with a screen) on the same Wi-Fi.
- A computer where you use **Claude Code** — macOS or Linux, with **Node.js 18+**.
  (Linux: `avahi-utils` for finding the Hub.)
- A Claude **Pro or Max** plan for the limit rings (token counts work with any plan).

## Install — three commands

```bash
git clone https://github.com/matthias-wortmann/nest-hub-claude-code-usage.git
cd nest-hub-claude-code-usage
node setup.js
```

The setup asks four short questions — language, which Nest Hub, connect Claude Code,
start automatically — and within a minute Funke appears on your Hub.

Just want to look first? `node server.js --demo --no-cast` and open
<http://localhost:8787/?demo=1>.

## Connect your Claude account

There is nothing to log in to. Funke uses two things Claude Code already provides:

1. **Token counts** — from the transcripts Claude Code stores on your computer
   (`~/.claude/projects`). Read locally, numbers only.
2. **Plan limits** — Claude Code passes your 5-hour and weekly usage to its
   [status line](https://code.claude.com/docs/en/statusline) after every answer. The setup adds
   Funke's `statusline.js` there (your settings are backed up first; an existing status line
   keeps working). The rings fill in after your next answer in Claude Code.

### Claude desktop app

The desktop app does not run status lines, so the rings would stay empty if you only use the
app. Two options:

- Use `claude` in a terminal now and then — the limits update with every answer there.
- Or let Claude refresh them: create a **scheduled task** in the app (e.g. hourly) with this
  prompt — it costs a few tokens per run:

  > Call the tool `mcp__ccd_session_mgmt__get_usage`. From `plan.windows`, take "5-hour limit"
  > and "Weekly · all models" (`percentUsed`, `resetsAt`). Run
  > `node "<path to repo>/scripts/write-limits.js" <5h %> <5h resetsAt> <week %> <week resetsAt>`.
  > Reply only with the script's output.

## Using it

| Do | Funke … |
| --- | --- |
| work in Claude Code | types on a tiny laptop with its claws; the status shows *working* |
| take a break | bobs, blinks, looks around, snaps its claws |
| stay away 45 min | closes its eyes, stalks droop (Zzz) |
| reach 80 % of the 5-hour window | sweats |
| tap Funke | jumps, waves its claws, shows hearts |
| tap a ring | explains it: *"Last 5 hours: 42 % used, resets at 14:56."* |

From 23:00 to 07:00 the screen dims (a touch wakes it). The picture drifts by a few pixels every
two minutes against burn-in. If you play music or a video on the Hub, Funke waits and comes back
when the Hub returns to its home screen.

Settings live in `~/.config/funke/config.json`:

| Key | Default | |
| --- | --- | --- |
| `language` | `auto` | `en`, `de`, `fr`, `es` or `auto` |
| `hubName` | | part of the Hub's name, e.g. `Office` |
| `hubHost` | | fixed IP instead of discovery |
| `port` | `8787` | |
| `showProjectName` | `true` | the speech bubble may name the folder you work in |

## Cloud mode (optional)

By default the Hub loads the dashboard from your computer, so it shows *no connection* while the
computer sleeps. In cloud mode a small Cloudflare Worker (free plan) serves the page and the last
numbers; your computer only pushes numbers when they change (≤ 720 writes/day, free limit 1 000).

1. Create a Cloudflare account and a **custom API token** with *Account · Workers Scripts · Edit*
   and *Account · Workers KV Storage · Edit* (+ *Workers Tail · Read* for live logs).
2. Store it without it appearing on screen (copy it first):
   ```bash
   pbpaste | tr -d '[:space:]' > ~/.config/funke/cloudflare-token && chmod 600 ~/.config/funke/cloudflare-token
   ```
   (Linux: `xclip -o` instead of `pbpaste`.)
3. `node cloud/deploy.js` — the running server switches the Hub over within a minute.

New keys any time: `node cloud/deploy.js --rotate`.

## How it works

```
 Claude Code ──transcripts──► server.js ──Cast (TLS :8009)──► Nest Hub opens the dashboard
     │                          ▲   │                              │
     └──status line──► limits.json  └──(cloud mode) push──► Worker ◄┘ polls every 5 s
```

- `lib/usage.js` reads the transcripts incrementally and keeps only counts.
- `lib/cast.js` is a tiny Cast V2 client (protobuf by hand) that starts the public
  [DashCast](https://github.com/madmod/dashcast) receiver and points it at the dashboard.
- On the Hub the page registers as a touch app via Google's Cast SDK, hides the SDK's media
  overlay (it swallows taps otherwise) and disables the idle timeout.
- `public/` is the dashboard: one screen, 1024 × 600, scaled to any display. `mascot.js` draws
  Funke as plain SVG — the 3D look is light gradients, highlights and soft shadows, no WebGL,
  so it runs smoothly on the Hub.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| *No Nest Hub found* | same Wi-Fi? On Linux install `avahi-utils`. Or set `hubHost` in the config. |
| Rings say *no data yet* | answer once in terminal `claude`; Pro/Max only; see *Claude desktop app*. |
| *no connection* on the Hub | is the server running? (`~/Library/Logs/funke.log` on macOS, `journalctl --user -u funke` on Linux) |
| macOS log: *Operation not permitted* | background apps may not read `~/Desktop`/`~/Documents` — move the folder (e.g. `~/funke`) and run `node setup.js` again. |
| Taps do nothing | reload by restarting the server; the log should show `Dashboard: tap – mascot`. |

## Uninstall

```bash
node uninstall.js
```

Removes autostart, restores your previous status line and releases the Hub; asks before deleting
`~/.config/funke`.

## Contributing

Issues and pull requests are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). New languages are
a single block in `public/i18n.js`. Security reports: [SECURITY.md](SECURITY.md).

## License and trademarks

[MIT](LICENSE). Funke and all artwork are original — an independent crab design, not a copy of any existing mascot. This is an independent community project, not
affiliated with or endorsed by Anthropic or Google. *Claude* and *Claude Code* are trademarks of
Anthropic; *Google Nest*, *Nest Hub* and *Chromecast* are trademarks of Google LLC.
