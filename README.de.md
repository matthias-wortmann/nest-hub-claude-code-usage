<div align="center">

# Funke — Claude-Code-Verbrauch auf deinem Google Nest Hub

**Eine niedliche Pixel-Krabbe auf deinem Nest Hub zeigt deine Claude-Code-Limits — das
5-Stunden-Fenster und die Woche — und reagiert darauf, was Claude gerade tut.**

[English](README.md) · **Deutsch**

<img src="docs/screenshots/hero.png" alt="Funke, eine Pixel-Krabbe mit Stielaugen und Scheren, neben zwei Ringen mit 42 % des 5-Stunden-Limits und 63 % des Wochenlimits auf einem Google Nest Hub" width="760">

</div>

## Wozu

Du steckst mitten in einer Claude-Code-Sitzung und fragst dich: *Wie viel ist von meinem
5-Stunden-Fenster noch übrig?* Funke beantwortet das mit einem Blick — auf dem Nest Hub, der
ohnehin auf deinem Schreibtisch steht.

## Was es kann

- **Deine echten Plan-Limits** — 5-Stunden-Fenster und Woche in Prozent, mit Zeitpunkt, wann sie wieder frei sind.
- **Eine Pixel-Krabbe mit Stimmungen** — Funke tippt mit den Scheren auf einem kleinen Laptop, während Claude arbeitet, schläft, wenn du weg
  bist, schwitzt kurz vor dem Limit und jubelt an Rekordtagen.
- **Touch** — Funke antippen: es hüpft. Ring antippen: es erklärt ihn.
- **4 Sprachen** — Deutsch, English, Français, Español.
- **Privat und sicher** — liest nur Zahlen, nie Prompts oder Code; kein Passwort, kein
  Login-Token; jede Anfrage braucht einen Schlüssel ([Details](SECURITY.md)).
- **Keine Abhängigkeiten** — reines Node.js, eigener Cast-Client.
- **Kostet keine Tokens** — die Animation läuft auf dem Hub.
- **Optionaler Cloud-Modus** — der Hub bleibt aktuell, auch wenn dein Computer schläft (Cloudflare, kostenlos).

<img src="docs/screenshots/moods.png" alt="Vier Stimmungen der Krabbe: wartet, tippt am Laptop, schläft, fast voll und schwitzt" width="760">

## Was du brauchst

- Einen **Google Nest Hub** (oder Nest Hub Max / Chromecast mit Bildschirm) im selben WLAN.
- Einen Computer mit **Claude Code** — macOS oder Linux, **Node.js 18+** (Linux: `avahi-utils`).
- Für die Limit-Ringe einen Claude-**Pro- oder Max**-Plan (Token-Zahlen gehen mit jedem Plan).

## Installation — drei Befehle

```bash
git clone https://github.com/matthias-wortmann/nest-hub-claude-code-usage.git
cd nest-hub-claude-code-usage
node setup.js
```

Der Assistent stellt vier kurze Fragen — Sprache, welcher Nest Hub, Claude Code verbinden,
automatisch starten — und eine Minute später erscheint Funke auf deinem Hub.

Erst mal schauen? `node server.js --demo --no-cast` und <http://localhost:8787/?demo=1> öffnen.

## Claude-Konto verbinden

Es gibt nichts, wo du dich anmelden müsstest. Funke nutzt zwei Dinge, die Claude Code schon liefert:

1. **Token-Zahlen** — aus den Transkripten, die Claude Code auf deinem Computer ablegt
   (`~/.claude/projects`). Lokal gelesen, nur Zahlen.
2. **Plan-Limits** — Claude Code gibt deiner
   [Statuszeile](https://code.claude.com/docs/en/statusline) nach jeder Antwort die Auslastung
   von 5-Stunden-Fenster und Woche mit. Der Assistent trägt dort Funkes `statusline.js` ein
   (vorher wird deine Einstellung gesichert; eine vorhandene Statuszeile läuft weiter).

### Claude-Desktop-App

Die Desktop-App ruft keine Statuszeile auf. Entweder ab und zu `claude` im Terminal nutzen, oder in
der App eine **geplante Aufgabe** (z. B. stündlich) mit diesem Auftrag anlegen — kostet pro Lauf
ein paar Tokens:

> Rufe das Tool `mcp__ccd_session_mgmt__get_usage` auf. Nimm aus `plan.windows` „5-hour limit“ und
> „Weekly · all models“ (`percentUsed`, `resetsAt`). Führe
> `node "<Pfad zum Repo>/scripts/write-limits.js" <5h %> <5h resetsAt> <Woche %> <Woche resetsAt>`
> aus. Antworte nur mit der Ausgabe des Skripts.

## Bedienung

| Du … | Funke … |
| --- | --- |
| arbeitest in Claude Code | tippt auf einem kleinen Laptop |
| machst Pause | wartet, blinzelt, grüsst |
| bist 45 Min. weg | schliesst die Augen, die Stiele hängen (Zzz) |
| erreichst 80 % des 5-Stunden-Fensters | schwitzt |
| tippst Funke an | hüpft, winkt mit den Scheren, zeigt Herzen |
| tippst einen Ring an | erklärt ihn: *„Letzte 5 Stunden: 42 % verbraucht, frei um 14:56.“* |

Von 23 bis 7 Uhr wird gedimmt (eine Berührung macht hell). Läuft Musik oder ein Video auf dem Hub,
wartet Funke und kommt danach zurück. Einstellungen: `~/.config/funke/config.json`
(`language`, `hubName`, `hubHost`, `port`, `showProjectName` — siehe englisches README).

## Cloud-Modus (optional)

1. Cloudflare-Konto und ein **eigenes API-Token** mit *Account · Workers Scripts · Edit* und
   *Account · Workers KV Storage · Edit* (+ *Workers Tail · Read* für das Live-Log) anlegen.
2. Token kopieren und ohne Anzeige speichern:
   `pbpaste | tr -d '[:space:]' > ~/.config/funke/cloudflare-token && chmod 600 ~/.config/funke/cloudflare-token`
3. `node cloud/deploy.js` — der laufende Server stellt den Hub binnen einer Minute um.

Neue Schlüssel jederzeit: `node cloud/deploy.js --rotate`.

## Probleme?

Siehe Tabelle *Troubleshooting* im [englischen README](README.md#troubleshooting). Häufigster Fall
auf dem Mac: Hintergrunddienste dürfen `~/Desktop` und `~/Documents` nicht lesen — Ordner z. B.
nach `~/funke` verschieben und `node setup.js` erneut ausführen.

## Deinstallieren

`node uninstall.js` — entfernt Autostart, stellt deine frühere Statuszeile wieder her, gibt den
Hub frei und fragt, bevor es `~/.config/funke` löscht.

## Lizenz und Marken

[MIT](LICENSE). Funke und alle Grafiken sind eigene Werke — ein eigenständiges Krabben-Design, keine Kopie eines bestehenden Maskottchens. Unabhängiges Community-Projekt, nicht
mit Anthropic oder Google verbunden. *Claude* und *Claude Code* sind Marken von Anthropic;
*Google Nest*, *Nest Hub* und *Chromecast* sind Marken der Google LLC.
