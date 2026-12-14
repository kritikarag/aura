# How Aura works

This document explains how the test version of Aura is built: where data lives, how each feature works under the hood, and what leaves the phone. It's meant for contributors, reviewers and anyone curious about the privacy model.

![Architecture](architecture.png)

## The big picture

- **No build step.** Plain HTML, CSS and vanilla JavaScript: `index.html` (the page skeleton), `css/aura.css`, and one small file per feature in `js/` (see `CODE-TOUR.md`). No framework, no bundler and no server-side code. Netlify serves it as a static file.
- **Everything runs on the phone.** Screens, logic, safety checks and storage all run in the tester's browser.
- **Only two things can ever leave the phone:**
  1. **Feedback**, when a tester chooses to submit the feedback form (sent to Netlify Forms).
  2. **AI reflection** on a single entry, when a tester taps "Reflect" (sent through a Cloudflare Worker to Cloudflare Workers AI). *This is switched off until the Worker is deployed.*
- **Deployment:** every push to `main` on GitHub triggers an automatic Netlify deploy.

## Where data lives

All personal data is stored in the browser's `localStorage`, under keys prefixed with `aura.`. If storage isn't available (some private modes), the app falls back to in-memory storage for that session.

| Key | What it holds |
|---|---|
| `aura.entries` | Journal entries: text, prompt, mood, time, sharing choice, spoken or typed, suggested Learn card |
| `aura.story` | My Story: short, fuller and private versions, plus tags |
| `aura.pp` | Pause plan: triggers, warning signs, chosen actions, the line to say, when to come back |
| `aura.body` | Body check-in chips, by day |
| `aura.todayMood` | Today's mood check-in |
| `aura.favs` | Starred calm exercises (the "go-to" list) |
| `aura.replies`, `aura.felt`, `aura.asks`, `aura.groups` | Wall activity (community mode only) |
| `aura.waitlist`, `aura.circleTheme`, `aura.city` | Support waitlist choices (community mode only) |
| `aura.savedCards`, `aura.learnSuggest` | Saved Learn cards; whether story-based suggestions are on |
| `aura.lang`, `aura.pal`, `aura.vis`, `aura.eyes`, `aura.pin` | Language, theme, Just watch scene, eyes-closed mode, PIN |
| `aura.welcomed`, `aura.fbDone`, `aura.fbNudgeOff` | Welcome screen and feedback prompts already seen |
| `aura.lastBackup`, `aura.bkSnooze`, `aura.instOff` | When the last backup was saved; backup and install reminders snoozed |
| `aura.syncBase`, `aura.syncPull`, `aura.syncAt` | Sync bookkeeping: what this phone and the cloud last agreed on, and when |

**Settings → Erase all my data** deletes every `aura.` key.

> **Note on the PIN:** the PIN is a privacy screen against someone casually picking up the phone. It is **not encryption**: entries in `localStorage` are stored in plain text. Encrypting entries at rest is on the roadmap.

## Features, under the hood

### Journal and voice
- Entries are saved to `aura.entries` with their prompt, mood and timestamp.
- **Talk instead of typing** uses the browser's Web Speech API (`SpeechRecognition`), set to `en-IN` or `hi-IN` to match the app's language. Interim words appear live, and final phrases are added to the text box. Browsers without support fall back to the keyboard's own mic.
- **Look back** shows an older entry on Today.

### Safety checks (on the device)
- **Crisis language:** when an entry or a Wall reply is saved, it's checked against an English and Hindi word list (for example "want to die", "जीना नहीं"). If there's a match, Aura shows a gentle "Would you like to talk to someone right now?" prompt with Tele-MANAS and 112. **Nothing is sent anywhere, and no one is alerted.**
- **Help now** is in the header on every screen. It opens the tester's go-to calm exercises, their pause plan, and the helplines.
- **Name check:** before an entry is shared to the Wall, capitalised words that look like names are flagged so the writer can remove them.
- **Contact details in replies:** Wall replies containing phone numbers, links or social handles are blocked.

### Body check-in
- Symptoms are logged per day in `aura.body`. Today shows any symptom logged on 3 or more of the last 14 days.
- A **"Worth showing a doctor"** card appears from **fixed rules**, not AI:
  - unintended weight loss logged on 2 or more of the last 14 days, or
  - hair fall and weight loss both logged in the last 14 days, or
  - any symptom logged on 7 or more of the last 14 days.
- The card lists same-day warning signs (fainting, chest pain, an irregular heartbeat, severe dizziness), and the **doctor summary** builds editable text from the last 14 days of symptoms and moods for the tester to copy.
- Aura never gives medicine advice, has no weight targets, and hides movement tips when weight loss is logged.
- *These thresholds are placeholders and still need review by a clinician.*

### Calm now
- 13 exercises, defined in an `EX` object with an English and a Hindi version of each:
  - **Breathing patterns** (long-exhale, box, double sigh) run on timed phases that scale a soft circle in and out.
  - **Guided step exercises** (tense and release, hand on heart, looking around slowly, leaves on a stream, a calm place) move through timed steps, with a Next button to skip ahead.
  - **Interactive ones:** 5-4-3-2-1 (tap a circle per thing noticed), the butterfly hug (alternating pulses), count back by 7, and worry later (saved as a journal entry).
  - **Just watch** and **leaves on a stream** draw animated scenes on a `<canvas>`, using colours from the current palette.
- **Eyes-closed mode** speaks each step with the browser's `speechSynthesis`. Where no voice is available, it plays soft rising and falling tones with the Web Audio API. Phones that support it also vibrate gently on each breath.
- After each exercise, "How do you feel now?" logs the result locally, and the tester can add the exercise to their go-to list.
- All animations slow down when the device's reduced-motion setting is on.

### Pause plan (anger)
- A small form saved to `aura.pp`. When opened, it shows the tester's warning signs, their chosen actions (Breathe and 5-4-3-2-1 start straight away) and their own line in large text.

### My Story
- Three layers: **short**, **fuller** and **private**. The "preview what they'll see" panel shows exactly what each sharing level would reveal. The private layer is never shown to anyone.

### Export for my therapist
- Journal → *Export for my therapist*: pick a range (last 2 weeks, last month, since the last export, or any dates) and what to include: entries (with edit marks), PHQ-9/GAD-7 scores, body check-ins, AI reflections (off by default) and My Story.
- **Save as PDF** fills a hidden `#printArea` and calls the browser's print, where the phone offers "Save as PDF". Print styles hide everything else and use plain black on white. **Share as text** uses the share menu; **Copy** the clipboard.
- **AI summary (optional):** only on tap, sends the entries in the range (capped at 12,000 characters) and the check-in scores to the Worker's `summary` mode. It writes for a therapist about "the writer", never diagnoses, and flags any entry that mentions danger with its date. It's marked as written by AI.

### Reading picked for you (Learn)
- People tap topic chips or add their own tags (up to 8, stored in `aura.learnTags`). Only the tags go to the Worker's `recommend` mode, never journal text.
- **The AI suggests, the code verifies.** The model (prompt `recommend-v1`) suggests about 8 books and 6 articles. The Worker then:
  - looks up every book on the Google Books API and keeps it only if the title and the author's surname match a real book that has a description. The cover, year and summary shown come from Google Books, not the AI. Duplicates are dropped.
  - keeps an article only if its link is on a fixed list of trusted sites (WHO, NHS, NIMH, Mind, APA, HelpGuide, Mental Health Foundation, NAMI, Tele-MANAS) and the page actually loads. Untrusted links are never opened.
  - tells the app how many suggestions were checked, so the screen can say how many were left out.
- Book cards show the cover, title, author and a one-line summary; tapping opens the full summary, the AI's "why it might help", and links to Amazon.in, Goodreads (search) and Google Books, which open in a new tab.
- Tags that sound like danger get the help sheet instead of a reading list. Results for the same tags are cached for a day in KV, and requests count toward the daily limits.
- Goodreads and Amazon can't be used to verify books (Goodreads stopped issuing API keys in 2020; Amazon's book API needs an approved affiliate account), so they're used for links only.
- The Worker can use Google's Gemini free tier for suggestions only (`REC_PROVIDER=gemini`), off by default because Google may use free-tier inputs to improve its products.

### Learn
- Nine research-based cards, an article on expressive writing, and five books, all written in the app.
- Each card carries its source, a strength-of-evidence label and a journal prompt.
- **Suggestions:** each card has a keyword pattern. After an entry is saved, the first matching card is suggested. This is skipped if the entry contains crisis language or the mood is "Heavy", and it can be turned off in Settings. Matching happens entirely on the device.

### The Wall (community)
- Switched on with `COMMUNITY` in `config.js`, once Supabase and the Worker are set up (`SETUP-COMMUNITY.md`). Signing in from the Wall doesn't ask for a sync passphrase.
- **Posting:** posts (up to 2,000 characters), replies (600) and a daily status (80) go to the Worker with the person's sign-in token. The Worker checks the sign-in first (so no AI is spent otherwise), refuses phone numbers, emails, links and handles, applies a crisis phrase list the AI can't overrule, then asks the model for one word: ok, crisis, unsafe, unkind (replies only) or unsure.
  - ok → shown; unsure or AI unavailable → held for a moderator; unsafe/unkind/contact → refused, and the typed text stays in the box; crisis → saved as private (only the writer sees it) and the help sheet opens; a reply in crisis isn't saved.
  - It then calls `community_publish()` in Postgres with a secret only the Worker knows, so nobody can skip the check by writing to the database.
- **Reactions:** six supportive emojis only (🫂 ❤️ 💪 🌱 🙏 🥺), each with a spoken label for screen readers. No laughing or thumbs-down on someone's hard day.
- **Anonymity:** the database grants no read access to the author column. Everyone sees a random, stable nickname (e.g. "Quiet Fern"). Reaction counts come from `post_reactions()`, which never reveals who reacted.
- **Reports:** a trigger counts reports; at 3, the post or reply is hidden until a moderator looks. Moderators (the `moderators` table) see a review queue on the Wall with Show it / Remove / Ban, through `mod_queue()`, `mod_set()` and `mod_ban()`.
- **Limits:** 10 posts and 30 replies per person per day (in Postgres), and AI checks share the Worker's daily total.
- **Local-only parts:** support circles, meetups and booking help are still demos, behind `CIRCLES=false`.

### Sending to someone you trust
- **Sending to someone you trust:** a journal entry, or the listener view of My Story (tags, short version and, if chosen, the fuller version, never the private one), can be sent with the Web Share API (`navigator.share`). That opens the phone's own share menu, so the text goes through WhatsApp, Telegram, email or whatever the person picks. Aura has no server involved. Where the share menu isn't available, there's a copy button instead.

### Installing and working offline
- `manifest.webmanifest` gives the app its name, colours and icons, so Chrome on Android offers "Install app" and iPhones can add it to the home screen. Settings shows an Install button when the browser allows it, or the steps for iPhone.
- `sw.js` is a service worker that saves the app's own files and fonts. The page itself is fetched from the network first, so testers always get the latest version, and falls back to the saved copy offline. It never touches journal data, the feedback form or the reflection Worker.

### Keeping data safe
Everything stays on the device, so there are three layers of protection, none of which uses a server:
- **Persistent storage:** on start, Aura asks the browser (`navigator.storage.persist()`) not to clear its data when the phone runs low on space. Installed apps are usually granted this.
- **Backups:** Settings → *Back up or restore* builds a JSON file of every `aura.` key except the PIN. With a passphrase, the data is encrypted with AES-GCM, using a key derived with PBKDF2 (SHA-256, 250,000 iterations, random salt). The file opens the phone's share menu (Google Drive, email, WhatsApp) or downloads.
- **Restore:** choosing a backup file (and its passphrase, if locked) replaces the data on the device, keeps the current PIN, and reloads the app. A wrong passphrase or a file that isn't an Aura backup changes nothing.
- **Reminder:** once someone has 3 entries and no backup, or a week has passed since the last backup with new entries since, a card on Today suggests saving one. "Later" hides it for 7 days.

### Optional sign-in and sync
- **Sign-in:** Supabase Auth, with a 6-digit email code (it works inside the installed app) or, optionally, Google.
- **Encryption on the phone:** the first time someone signs in, they create a *sync passphrase*. Aura turns it into an AES-GCM key with PBKDF2 (SHA-256, 600,000 iterations, a random salt stored in `vaults`). The key is created as non-extractable and kept in IndexedDB, so that phone never asks again. A small encrypted check value lets a new device tell whether a typed passphrase is right.
- **What's stored:** each journal entry is its own row (`entry:<id>`), and every other setting is a row (`k:<name>`). Each row is encrypted separately, with its label bound in as extra authenticated data, so rows can't be swapped. The server sees only labels, ciphertext and timestamps. The PIN and device-only settings never sync.
- **Merging:** a three-way sync compares this phone, the cloud, and the last version both agreed on (`aura.syncBase`). A side that changed wins over one that didn't. Deletions are uploaded as markers, so they spread to other devices. If both sides edited the same item, this phone's version is kept, and an entry deleted on one phone but edited on another is kept rather than lost. Sync runs on opening the app, a few seconds after any change, and when the phone comes back online.
- **Security on the server:** row-level security in `supabase.sql` lets each person read and write only their own rows. `delete_my_account()` deletes the caller's sign-in, and the cascades remove all their rows.
- **Signing out** removes the key and the session from the phone but keeps the journal. **Erase all my data** also signs out, and leaves the encrypted cloud copy until the account is deleted.

### Feedback form
- Built on **Netlify Forms**. A hidden static `<form name="feedback" data-netlify="true">` in `index.html` lets Netlify detect the form at deploy time. The in-app form posts URL-encoded data to `/` with `form-name=feedback`.
- It sends only the answers, plus the app language and the number of entries written. It never sends journal content. A honeypot field filters out bots.
- Responses appear in Netlify → Forms (and by email, if notifications are on).

### AI reflection (off until the Worker is deployed)
- The button only appears when `REFLECT_URL` is set in `js/config.js`.
- When it's on, the app sends **one entry**, its prompt and short snippets of up to three recent entries to the Cloudflare Worker in `worker.js`.
- The **Worker**:
  - uses Cloudflare Workers AI through a built-in binding (`AI`), so there's no API key at all. The default model is Google's Gemma 4 26B (`@cf/google/gemma-4-26b-a4b-it`), chosen because it handles Hindi well and uses little of the free daily allowance. Cloudflare doesn't keep or train on what's sent.
  - only accepts requests from the app's own origin
  - applies per-person and global daily limits (optionally stored in Cloudflare KV)
  - adds the reflection rules on the server, so the app can't change them
  - can use the Claude API instead (`PROVIDER=anthropic` plus an `ANTHROPIC_API_KEY` secret)
  - turns "free allowance used up" into a friendly limit message, saying whether it's the person's own limit or everyone's for the day
  - checks each answer is the JSON shape asked for, and if not, asks the model once more, showing it its reply
  - tags every answer with the prompt version (`reflect-v2`, `screen-v1`, `summary-v1`) and model, which the app stores with each reflection
  - stores and logs nothing
- **The reflection rules:** mirror without judging, validate feelings but not one-sided interpretations, never minimise real harm, gently name the writer's own part when it's there, offer other readings only as questions, use no labels or diagnoses, never flatter or act as a companion, point out loops, and suggest a small real-world step. If the entry suggests danger, the step is Tele-MANAS or someone the writer trusts.

### Mood check-in (PHQ-9 and GAD-7)
- Support → *Check in on your mood* shows the two standard questionnaires in their official English wording, with the usual 2-week question, the four answers and the "how difficult" question. In Hindi mode it shows the official Hindi (India) versions from phqscreeners.com word for word (`SCREEN_HI`). The Hindi GAD-7 form has no "how difficult" question, so it reuses the identical one from the Hindi PHQ-9.
- **Scoring is fixed, never AI:** each answer scores 0–3. PHQ-9 bands are 0–4 minimal, 5–9 mild, 10–14 moderate, 15–19 moderately severe and 20–27 severe. GAD-7 bands are 0–4 minimal, 5–9 mild, 10–14 moderate and 15–21 severe.
- **Self-harm question:** any answer above "Not at all" on PHQ-9 question 9 shows Tele-MANAS and 112 straight away, and again at the top of the result, whatever the total.
- **Results** say "your answers suggest … symptoms" with a next step for that band, plus a clear note that it's a screening, not a diagnosis. Results are saved in `aura.screens` (synced and backed up like everything else), with earlier results listed and a summary to send or copy for a professional.
- **Optional AI explanation:** sends only the scores, bands, answers and the "how difficult" answer, never journal text, to the Worker's `screen` mode. Its rules forbid diagnosing or naming any condition beyond "symptoms of depression/anxiety", and put helplines first if the self-harm answer was above zero.
- PHQ-9 and GAD-7 were developed by Drs. Robert L. Spitzer, Janet B.W. Williams, Kurt Kroenke and colleagues, with an educational grant from Pfizer Inc. No permission is required to reproduce, translate, display or distribute them.

### Themes and language
- **Hindi is paused.** `HINDI = false` in `js/config.js` hides the language button and keeps the app in English. The Hindi text stays in `strings.js`, but it reads as too literal, so it will be rewritten in natural, spoken Hindi and reviewed by a native speaker before it's switched back on. The official Hindi PHQ-9 and GAD-7 wording is validated and can be reused unchanged.
- Colours are CSS custom properties using `light-dark()`, so every theme works in light and dark mode. The theme is set with a `data-pal` attribute on `<html>`.
- Calm screens switch to a cooler, low-saturation palette, and Help now always stays a warm coral.
- All interface text lives in a `T` object with `en` and `hi` versions. The welcome screen and the article are English-only for now.

## Deploying your own copy

See [`SETUP.md`](../SETUP.md). In short: host the repository's files on any static host (Netlify, GitHub Pages), optionally deploy `worker.js` on Cloudflare Workers with your own API key, and set `REFLECT_URL` in `index.html`.
