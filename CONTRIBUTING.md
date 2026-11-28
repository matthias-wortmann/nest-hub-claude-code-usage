# Contributing

Thanks for helping! Funke stays deliberately small: **no dependencies**, plain Node.js and plain
browser JavaScript, one screen.

## Getting started

```bash
node server.js --demo --no-cast     # http://localhost:8787/?demo=1&mood=working&lang=de
node --test                         # all tests
```

Demo URL parameters: `mood=idle|working|sleeping|tired|party`, `lang=en|de|fr|es`,
`pct5=86`, `pct7=40`, `shot=1` (no transitions).

## Good first contributions

- **A new language** — copy the `en` block in `public/i18n.js`, translate, add the code to
  `LANGUAGES` and to `setup.js`.
- **A new mood or outfit** — Funke is drawn from text maps in `public/mascot.js` (8-px cells,
  22 × 18). Add a group there and a mood rule in `public/style.css`.
- **Windows autostart** in `setup.js`.

## Rules

- Never read, store or send prompts, code or file contents — numbers only.
- Every new endpoint needs the key check and a test.
- Run `node --test` and, for visual changes, `node scripts/screenshots.js` (with the demo server
  running) and include the updated screenshots.
- Keep artwork original — no third-party logos or characters.
