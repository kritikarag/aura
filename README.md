# Aura

**A private journal and support app for whenever things feel hard.** Write or talk through what's on your mind, calm down in difficult moments, understand your patterns, and find your way back to real people and real help. Built for India, runs in any phone browser, and works offline.

**Try the test version:** [aura-test-fs5z.netlify.app](https://aura-test-fs5z.netlify.app)

> **Aura is an early test version** for adults (18+). It isn't a replacement for therapy, a doctor or emergency help.
> In India, if you're in danger, call **112**. For a free, trained counsellor any time, call **Tele-MANAS: 14416** or **1-800-891-4416**.

## Why Aura

Therapy is expensive and still taboo for many people. Retelling your past to every new person is exhausting. And most apps either take your side no matter what, or tell you what you want to hear. Aura is a neutral, private space: it helps you heal from what was done to you, and change the patterns you want to leave behind.

## Screenshots

<table>
<tr>
<td align="center"><img src="docs/screenshots/01-opening.png" width="190"><br><sub>A calm opening</sub></td>
<td align="center"><img src="docs/screenshots/02-today.png" width="190"><br><sub>Today</sub></td>
<td align="center"><img src="docs/screenshots/03-reflection.png" width="190"><br><sub>AI reflection</sub></td>
<td align="center"><img src="docs/screenshots/04-checkin.png" width="190"><br><sub>Mood check-in</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/05-learn.png" width="190"><br><sub>Reading picked for you</sub></td>
<td align="center"><img src="docs/screenshots/06-research.png" width="190"><br><sub>Research in plain words</sub></td>
<td align="center"><img src="docs/screenshots/07-export.png" width="190"><br><sub>Export for a therapist</sub></td>
<td align="center"><img src="docs/screenshots/08-wall.png" width="190"><br><sub>The Wall</sub></td>
</tr>
</table>

<sub>Screenshots use made-up sample data.</sub>

## Features

### Write and reflect

| Feature | What it does |
|---|---|
| **Journal** | Write, or tap the mic and talk. Guided prompts, a daily mood check, edit any entry later. |
| **AI reflection** | On request, Aura reflects one entry back: what it hears, another way to see it, your own part (only when there is one), and one small step. It never diagnoses or takes sides. |
| **Things Aura should keep in mind** | An optional note in Settings about what's going on in your life ("I moved cities recently"), so reflections fit your situation. It's only sent with an entry you ask Aura to reflect on. |
| **My Story** | Write your history once, in short, fuller and private layers, and send the right one to someone you trust so you don't have to retell it. |
| **Export for a therapist** | Pick any dates and what to include, add an optional AI summary, and save a clean PDF or share it as text. |

### Calm down

| Feature | What it does |
|---|---|
| **Calm now** | 13 short exercises (breathing, grounding, imagery, thinking), with your favourites one tap from Today and an eyes-closed mode with voice or soft tones. |
| **Pause plan** | Your own plan for when anger rises: warning signs, what helps, and the words you want to say. |
| **Help now** | On every screen: your go-to exercises, your pause plan, and helplines. |

### Understand yourself

| Feature | What it does |
|---|---|
| **Mood check-in** | The standard PHQ-9 and GAD-7 questionnaires, scored by fixed rules, with plain-language results and an optional AI explanation. A screening, never a diagnosis. |
| **Body check-in** | Note everyday things like poor sleep or headaches, or anything else in your own words. Aura spots patterns, suggests a doctor when something keeps coming up for a week or more, and builds a summary to show them. |
| **Reading picked for you** | Tell Aura what you're going through. AI suggests books and articles, and every one is checked against real catalogues and trusted health sites before you see it. |
| **Research in plain words** | Review papers from research journals, most-cited first, with a plain-language summary written only from the paper's own abstract. |
| **From Aura** | Short, research-based reads, each with its source and how strong the evidence is. |

### Connect

| Feature | What it does |
|---|---|
| **The Wall** *(switched off until set up)* | Share anonymously under a random nickname, react with supportive emojis, and reply. Every post is checked by AI first, and posts that suggest someone is in danger stay private while help is shown. |
| **Support** | A step-by-step guide to trained help, from peer listeners to counselling, plus free helplines. |

### Private and safe by design

| Feature | What it does |
|---|---|
| **Stays on your phone** | Your journal is stored on your device. No accounts needed, no tracking, no ads. |
| **Optional encrypted sync** | Sign in with an email code and your journal is locked with your own passphrase before it leaves the phone, so the server only stores scrambled data. |
| **Backup and restore** | Save everything to a file, optionally passphrase-protected, and restore it on any phone. |
| **Install and offline** | Add Aura to your home screen; it opens like an app and works without internet. |
| **Safety first** | Crisis language always offers help; fixed rules, never AI, handle scoring and crisis checks; a PIN screen. |

## How it works

![Aura architecture](docs/diagrams/architecture.png)

Aura is built around a **thin, privileged middle**:

- **The phone does almost everything.** The whole app is plain HTML, CSS and JavaScript with no framework or build step, so it loads fast on low-end phones and works offline. Journals, check-ins and settings are stored on the device.
- **One Cloudflare Worker** is the only part that talks to AI or outside services. It holds the prompts, the daily limits and the checks, so the app can't be used to change them. It runs Google's Gemma 4 on Cloudflare's free Workers AI, needs no API key, and stores nothing.
- **AI is grounded, validated and versioned.** Every answer is checked for shape and retried once if malformed. Book and article suggestions are verified against Open Library, Google Books and trusted health sites; research comes straight from OpenAlex and Europe PMC; paper summaries are written only from the real abstract. Every answer carries the prompt version that produced it.
- **Rules decide, models explain.** Crisis detection, PHQ-9 and GAD-7 scoring, and the Wall's crisis and contact checks are fixed rules. The model never makes a safety decision.
- **Supabase** (optional) handles sign-in, stores end-to-end encrypted sync rows, and runs the Wall with row-level security, hidden authors and moderator tools.
- **It costs nothing to run** at test scale: free plans of Netlify, Cloudflare and Supabase, free public catalogues, and caps that keep AI use inside the free daily allowance.

The full system design, with requirements, request flows, the data model, safety layers, the threat model, capacity and cost, failure modes and trade-offs, is in **[docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md)**.

## Repository layout

```
aura/
├── app/                    The website (what Netlify serves)
│   ├── index.html          Page skeleton; loads styles and scripts in order
│   ├── css/aura.css        All styles and colour themes (light and dark)
│   ├── js/
│   │   ├── base/           Settings (config.js), content, interface text, helpers, drawing screens
│   │   ├── data/           Install prompt, backups, encrypted sync
│   │   ├── features/       One file per feature: journal, reflection, export, learn, wall…
│   │   └── start/          Tap handling (actions.js) and start-up (main.js)
│   ├── sw.js               Offline helper (service worker)
│   ├── manifest.webmanifest, icons/   Installing Aura as an app
├── worker/
│   ├── src/
│   │   ├── index.js        Entry point: checks the caller, picks the mode
│   │   ├── modes/          One file per AI feature: reflect, screen, summary, recommend, research…
│   │   ├── sources/        Real catalogues: Open Library, Google Books, OpenAlex, Europe PMC
│   │   └── prompts.js, models.js, safety.js, limits.js   Shared pieces
│   ├── wrangler.toml       Deploy settings (npx wrangler deploy)
│   └── SETUP.md            How to deploy it
├── database/
│   ├── sync.sql            Encrypted sync tables, row-level security, account deletion
│   ├── community.sql       The Wall: posts, reactions, reports, moderator tools
│   └── SETUP-SYNC.md, SETUP-COMMUNITY.md
├── evals/                  AI quality: 43 tricky cases, automatic checks, an optional AI judge
├── tests/
│   ├── app/                Browser tests of every screen (Playwright)
│   ├── worker/             Worker tests with a fake model and fake catalogues (Node)
│   ├── database/           Database rule tests on a real local Postgres
│   ├── evals/              Tests for the eval's own checks
│   └── fakes/              Stand-ins for Supabase and the community backend
├── docs/
│   ├── HOW-IT-WORKS.md     System design and feature details
│   ├── CODE-TOUR.md        Where everything is and how to change common things
│   ├── diagrams/           Architecture and flow diagrams (sources + PNGs)
│   └── screenshots/
├── netlify.toml            Hosting settings (website in app/, automatic deploys paused)
└── .github/workflows/      Runs every test on each push
```

## Running it yourself

1. **The app:** serve the `app/` folder from any static host, or locally with `python -m http.server -d app`.
2. **AI features (optional):** deploy the Worker in `worker/` with `npx wrangler deploy` and set `REFLECT_URL` in `app/js/base/config.js`. See [`worker/SETUP.md`](worker/SETUP.md).
3. **Sync (optional):** [`database/SETUP-SYNC.md`](database/SETUP-SYNC.md). **The Wall (optional):** [`database/SETUP-COMMUNITY.md`](database/SETUP-COMMUNITY.md).
4. **Tests:** `pip install -r requirements-dev.txt`, `python -m playwright install chromium`, then `python -m pytest`. See [`tests/README.md`](tests/README.md).

## Known limitations

- The Wall is built but switched off until Supabase and the Worker are set up for it. Support circles and meetups are still demos.
- A forgotten sync passphrase can't be recovered (the phone's own copy is unaffected).
- On iPhone, the home-screen app and Safari keep separate storage; use backup and restore to move between them.
- The PIN is a privacy screen, not encryption of data on the phone.
- The check-in wording, body-symptom thresholds and Learn content still need a clinician's review.
- English only for now; Hindi is paused until it's rewritten in natural, spoken Hindi.
- Book suggestions take about 30 seconds on the free AI.

## Feedback

Testers can use **Share feedback** in the app (on Today and in Settings). Issues and suggestions are welcome in this repository.
