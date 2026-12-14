# Aura (test version)

Aura is a private journaling and support web app for people dealing with depression, loneliness, childhood trauma and strained relationships. It runs in any phone browser, in English for now (a Hindi version is planned).

**Try it:** [aura-test-fs5z.netlify.app](https://aura-test-fs5z.netlify.app)

> **Early prototype.** Aura is for adults (18+) and isn't a replacement for therapy, a doctor or emergency help.
> In India, if you're in danger, call **112**. To talk to a trained counsellor (free, 24×7), call **Tele-MANAS: 14416** or **1-800-891-4416**.

## Why Aura exists

Many people struggle alone. Therapy is expensive and often taboo, retelling your past to every new person is exhausting, and most tools either take sides or just tell you what you want to hear. Aura is a neutral space to understand yourself, calm down in hard moments, and find your way back to real people and real help, whether you're healing from what was done to you or changing patterns you want to leave behind.

## Screenshots

<table>
<tr>
<td align="center"><img src="docs/screenshots/02-today.png" width="200"><br><sub>Today</sub></td>
<td align="center"><img src="docs/screenshots/04-journal.png" width="200"><br><sub>Journal</sub></td>
<td align="center"><img src="docs/screenshots/05-entry.png" width="200"><br><sub>Entry with a suggested read</sub></td>
<td align="center"><img src="docs/screenshots/06-my-story.png" width="200"><br><sub>My Story</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/10-help-now.png" width="200"><br><sub>Help now</sub></td>
<td align="center"><img src="docs/screenshots/11-exercise-library.png" width="200"><br><sub>Exercise library</sub></td>
<td align="center"><img src="docs/screenshots/12-breathe.png" width="200"><br><sub>Breathing exercise</sub></td>
<td align="center"><img src="docs/screenshots/13-leaves-on-a-stream.png" width="200"><br><sub>Leaves on a stream</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/14-pause-plan.png" width="200"><br><sub>Pause plan</sub></td>
<td align="center"><img src="docs/screenshots/03-body-checkin.png" width="200"><br><sub>Body check-in</sub></td>
<td align="center"><img src="docs/screenshots/07-learn.png" width="200"><br><sub>Learn</sub></td>
<td align="center"><img src="docs/screenshots/09-support.png" width="200"><br><sub>Support</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/16-feedback.png" width="200"><br><sub>Feedback form</sub></td>
<td align="center"><img src="docs/screenshots/01-welcome.png" width="200"><br><sub>Welcome screen</sub></td>
</tr>
</table>

<sub>Screenshots use sample data.</sub>

## Features

- **Journal:** write, or tap the mic and talk. Guided prompts, a daily mood check-in, and a look back at older entries.
- **My Story:** write your history once in three layers (short, fuller, private), choose which one a listener sees, and send it to someone you trust through your phone's share menu.
- **Calm now:** 13 short exercises in four groups (breathing, body and senses, imagery, thinking). Star the ones that help to make them your go-to, and use eyes-closed mode for voice or soft-tone guidance.
- **Pause plan:** a personal plan for when anger rises, one tap away.
- **Body check-in:** optional daily symptom chips, recurring patterns, a "worth showing a doctor" card based on fixed rules, and an editable doctor summary. It never gives medicine advice and has no weight targets.
- **Learn:** short cards, an article and book picks based on research and researchers' books, each with its source and strength of evidence. Aura can suggest a card based on what you write, matched on the device.
- **Sharing, on your terms:** every entry is private unless you send it to someone you trust, through WhatsApp, Telegram, email or any app on your phone. Aura itself never sends anything.
- **Support:** a step-by-step guide to trained help, from peer listeners to one-to-one counselling, plus free helplines.
- **Install and offline:** add Aura to your home screen and it opens like an app with its own icon, and works without internet.
- **Optional sign-in and sync:** sign in with an email code (or Google) to keep the journal safe automatically and get it back on another phone. Everything is encrypted on the phone with the person's own sync passphrase before upload, so the server only stores scrambled text.
- **Backup and restore:** save your journal, story and settings as a file (optionally locked with a passphrase) and restore it on a new phone or after reinstalling.
- **Mood check-in:** the PHQ-9 (depression symptoms) and GAD-7 (anxiety symptoms) questionnaires, scored by fixed rules, with plain-language results, a summary to show a professional, and an optional AI explanation. It's a screening, not a diagnosis, and any answer above zero on the self-harm question shows helplines straight away.
- **Safety:** Help now on every screen, a gentle on-device check that offers help if an entry suggests danger, a PIN screen, and helplines throughout.
- **Feedback:** an in-app form for testers.
- **AI reflection (off in this test round):** an opt-in reflection on a single entry that mirrors without simply agreeing, gently names the writer's own part, and never diagnoses or labels anyone.

## How it works

![Architecture](docs/architecture.png)

- **No build step.** Plain HTML, CSS and vanilla JavaScript: `index.html`, `css/aura.css` and one small file per feature in `js/`, served by Netlify. Every push to `main` deploys automatically.
- **Private by design.** Journal entries, My Story, pause plans and body logs are stored only in the browser's `localStorage`. There are no accounts and no analytics.
- **Only what you choose leaves the phone:** feedback you submit (Netlify Forms); when AI is switched on, a single entry you ask to reflect on, or your check-in answers when you ask for an explanation (sent through a Cloudflare Worker to Cloudflare Workers AI, which doesn't keep or train on it); and, if you turn on sync, your journal encrypted with your own passphrase.
- **Safety logic runs on the device:** crisis-language checks, doctor-alert rules and Learn suggestions all run locally.

For details on data storage, each feature's logic, the reflection rules and the Worker, see **[docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md)**.

## Project structure

| Path | What it is |
|---|---|
| `index.html` | The page skeleton; loads the styles and scripts |
| `css/aura.css` | All styles and colour themes |
| `js/` | The app, one small file per feature (see `docs/CODE-TOUR.md`) |
| `js/config.js` | Settings you fill in: Worker address, community switch, Supabase keys |
| `manifest.webmanifest`, `icons/` | App name, colours and icons for installing Aura |
| `supabase.sql` | Database setup for optional sync: tables, row-level security, account deletion |
| `supabase-community.sql`, `SETUP-COMMUNITY.md` | The community Wall's database and how to switch it on |
| `SETUP-SYNC.md` | How to turn on sign-in and sync |
| `sw.js` | Offline helper (service worker): caches the app's own files, never journal data |
| `worker.js` | Cloudflare Worker for AI: reflections, check-in explanations, export summaries and community moderation. Applies limits and the rules, checks every answer's shape (retrying once), tags each with its prompt version, and calls Cloudflare Workers AI (free, no key) or, optionally, Claude |
| `SETUP.md` | Step-by-step deployment guide |
| `docs/HOW-IT-WORKS.md` | Technical details |
| `docs/CODE-TOUR.md` | Where everything is, how to change common things, and the design decisions |
| `tests/` | End-to-end tests (pytest + Playwright), Worker tests (Node) and database rule tests (Postgres); run on GitHub after every push |
| `tools/eval_reflections.py` | Scores the AI's reflections on 40 tricky entries with automatic checks and an optional AI judge |
| `docs/architecture.png` | Architecture diagram |
| `docs/screenshots/` | App screenshots |

## Running your own copy

1. Host the repository's files on any static host (Netlify or GitHub Pages).
2. Optional, for AI reflection: follow `SETUP.md` to deploy `worker.js` on Cloudflare with a Workers AI binding and `ALLOWED_ORIGIN`, then set `REFLECT_URL` in `js/config.js`.
3. Optional, for feedback: on Netlify, turn on **Forms → Form detection** and redeploy.

See [`SETUP.md`](SETUP.md) for full instructions.

## Known limitations

- The community Wall is built but switched off (`COMMUNITY=false`) until Supabase and the Worker are set up for it (`SETUP-COMMUNITY.md`). Support circles and meetups are still demos (`CIRCLES=false`).
- Sync needs a Supabase project (see `SETUP-SYNC.md`). Until it's set up, data lives only on the device, and backups are manual files.
- A forgotten sync passphrase can't be recovered. The phone's own copy is unaffected.
- On iPhone, the home-screen app and Safari keep separate storage. Use backup and restore to move data between them.
- The PIN is a privacy screen, not encryption.
- The Learn content and the doctor-alert thresholds still need review by a clinician.
- The app is English-only for now; Hindi is paused until it's rewritten in natural Hindi.
- Voice input depends on browser support (it works best in Chrome).

## Feedback

Testers can use the in-app **Share feedback** form (on Today and in Settings). Issues and suggestions are also welcome in this repo.
