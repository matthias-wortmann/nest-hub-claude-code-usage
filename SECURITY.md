# Security

## What Funke touches

| Data | Where | Who can read it |
| --- | --- | --- |
| Token counts, model, project folder name of your last answer | read from `~/.claude/projects/**/*.jsonl` | only the server on your computer |
| Plan limits (5 h, week) | `~/.config/funke/limits.json`, written by the status line | you (file mode 600) |
| Dashboard key, cloud keys, Cloudflare token | `~/.config/funke/` | you (folder 700, files 600) |

Funke **never** reads or sends prompts, code, file contents, your Claude login or any token of
yours. It needs no Claude password and no API key. Plan limits arrive through the documented
[Claude Code status line](https://code.claude.com/docs/en/statusline) interface.

## Design

- **Every API call needs a key.** `/api/state` and `/api/log` require the random dashboard key
  (`?k=…`, 144 bits), compared in constant time. In cloud mode reading and writing use two
  different keys; the write key never leaves your computer.
- **Security headers on every page:** CSP (`default-src 'self'`; scripts only from this origin
  and Google's Cast SDK on `www.gstatic.com`; `frame-ancestors 'none'`), `Referrer-Policy:
  no-referrer` (the key in the URL is never sent as a referrer), `X-Content-Type-Options`,
  `X-Frame-Options: DENY`, HSTS in cloud mode. `style-src 'unsafe-inline'` and
  `ws://localhost:8008` are needed by the Cast SDK on the device.
- **Text, not HTML:** everything from your data (project names) is set with `textContent`.
- **Local server:** read-only (GET/HEAD), no path traversal, request bodies capped. It listens
  on the local network only in local mode (the Hub must reach it); in cloud mode it binds to
  `127.0.0.1`.
- **No dependencies.** Nothing to audit beyond this repository (Node.js built-ins only;
  `wrangler` is fetched by `npx` only if you use cloud mode).
- **Least privilege for Cloudflare:** use an API token with only *Workers Scripts: Edit* and
  *Workers KV Storage: Edit* (+ *Workers Tail: Read* if you want live logs).

## Known limits

- The dashboard URL including the read key passes through the third-party **DashCast** Cast
  receiver that opens the page on the Hub. That key can only read your numbers. Rotate it any time
  with `node cloud/deploy.js --rotate` (cloud) or by deleting `key` from
  `~/.config/funke/config.json` and restarting (local).
- Cast devices use self-signed certificates; the Cast protocol offers no way to verify them.
- In local mode anyone on your network who learns the key can read your numbers. Use cloud mode
  or a trusted network.

## Reporting a vulnerability

Please use GitHub's **private vulnerability reporting** (Security → Report a vulnerability) and
do not open a public issue. You will get an answer within a few days.
