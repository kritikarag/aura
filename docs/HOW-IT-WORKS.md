# How Aura works

A system design write-up of Aura: what it has to do, how it's built, how each request flows, where data lives, how it stays safe and private, what it costs, and the trade-offs behind each decision. Part 2 goes feature by feature.

- [Part 1 · System design](#part-1--system-design)
  - [1. Requirements](#1-requirements)
  - [2. Architecture](#2-architecture)
  - [3. Components](#3-components)
  - [4. Key flows](#4-key-flows)
  - [5. The AI layer](#5-the-ai-layer)
  - [6. Data model](#6-data-model)
  - [7. Safety design](#7-safety-design)
  - [8. Security and privacy](#8-security-and-privacy)
  - [9. Capacity and cost](#9-capacity-and-cost)
  - [10. Failure modes](#10-failure-modes)
  - [11. Scaling path](#11-scaling-path)
  - [12. Key decisions and trade-offs](#12-key-decisions-and-trade-offs)
  - [13. Testing and quality](#13-testing-and-quality)
- [Part 2 · Feature by feature](#part-2--feature-by-feature)

---

## Part 1 · System design

### 1. Requirements

**What Aura must do (functional)**

| # | Requirement |
|---|---|
| F1 | Let a person write or speak journal entries, check in on mood and body, and look back over time |
| F2 | Offer calm-down exercises, a pause plan for anger, and help that's one tap away on every screen |
| F3 | Reflect on a single entry with AI when asked: mirror without judging, name the writer's own part when it's there, never diagnose |
| F4 | Screen for depression and anxiety symptoms (PHQ-9, GAD-7) and explain the result in plain words |
| F5 | Recommend books, articles and research that fit what the person is going through, and summarise papers in plain words |
| F6 | Export a date range of the journal for a therapist, with an optional AI summary |
| F7 | Optionally sync the journal across devices, and back it up to a file |
| F8 | Optionally let people share anonymously on a moderated community Wall |

**How well it must do it (non-functional)**

| Property | Target | How Aura meets it |
|---|---|---|
| Privacy | Journal text never stored on a server in readable form | Lives on the phone; sync is end-to-end encrypted; AI sees one entry only on tap and stores nothing |
| Safety | Crisis handling never depends on a model | Fixed rules on the phone and in the Worker; models only explain |
| Cost | ₹0 a month at test scale | Free plans of Netlify, Cloudflare, Supabase; free public catalogues; daily caps |
| Availability | Core features work with no internet | Everything but AI, sync and the Wall runs on the phone; a service worker caches the app |
| Reach | Works on low-end Android phones over slow networks | No framework, no build step, small files, no heavy assets |
| Trust | No invented facts shown as real | Books, papers and links are verified against real sources before display |

**Out of scope for now:** accounts as a requirement (sign-in is optional), analytics or tracking, Hindi (paused until rewritten naturally), paid features.

### 2. Architecture

![Aura architecture](diagrams/architecture.png)

<sub>Source: [`diagrams/architecture.dot`](diagrams/architecture.dot) (Graphviz).</sub>

Aura has four layers:

1. **The phone** runs the whole app: screens, logic, safety rules and storage. It works offline.
2. **One Cloudflare Worker** is the only thing that talks to AI models and outside catalogues. It holds the prompts, the limits and the checks, so the app can't be used to change them.
3. **Supabase** handles optional sign-in, stores encrypted sync rows, and holds the community Wall.
4. **Free public sources** (Open Library, Google Books, OpenAlex, Europe PMC, trusted health sites) are where facts come from, so the AI never has to be trusted for them.

The key design idea is a **thin, privileged middle**: the app is static and runs on the person's device, and everything that needs a secret, a model or a rule people mustn't bypass sits in one small Worker.

### 3. Components

| Component | Where | Responsibility | Tech |
|---|---|---|---|
| App shell | `app/index.html`, `app/css/` | Page skeleton, styles, themes in light and dark | HTML, CSS custom properties with `light-dark()` |
| App logic | `app/js/` | Screens, state, safety rules, storage, sync, sharing | Vanilla JavaScript, about 25 small files, no bundler |
| Offline | `app/sw.js`, `app/manifest.webmanifest` | Installable app, offline copy, network-first updates | Service worker, Web App Manifest |
| AI gateway | `worker/src/` (one file per mode in `modes/`) | Modes for reflect, screen, summary, recommend, research, paper summaries and community moderation; caps; validation; caching | Cloudflare Workers, Workers AI (Gemma 4), KV |
| Sync database | `database/sync.sql` | Encrypted per-item rows, row-level security, account deletion | Supabase Postgres + Auth |
| Community database | `database/community.sql` | Posts, replies, reactions, reports, moderation tools, hidden authors | Postgres functions, triggers, column grants |
| Evals | `evals/` | Score reflections on 43 tricky cases; compare prompt versions | Python |
| Tests | `tests/` | Browser tests, Worker tests, database rule tests | pytest, Playwright, Node, Postgres |

Inside the app, scripts load in a fixed order and share one global scope (no build step):

| Folder | Files | Role |
|---|---|---|
| `app/js/base/` | `config`, `content`, `strings`, `core`, `ui` | Settings, written content, interface text, storage helpers, drawing screens and sheets |
| `app/js/data/` | `install`, `backup`, `sync` | Install prompt, backup files, encrypted sync |
| `app/js/features/` | one file per feature | Today, Journal, Reflection, Export, My Story, Learn, Check-in, Support, Pause plan, Calm, Voice, Body, Wall, Opening, Feedback |
| `app/js/start/` | `actions`, `main` | Every tap goes through one delegated handler (`data-act`); start-up |

Rendering is deliberately simple: each screen is a function returning an HTML string, `render()` picks the screen from the current tab and view, and every button carries a `data-` attribute handled in `actions.js`.

Inside the Worker, the code is ES modules that wrangler bundles into one file at deploy time:

| File | Role |
|---|---|
| `src/index.js` | Entry point: CORS and origin check, reads the request, routes `mode` to one handler |
| `src/modes/` | One file per feature: `reflect`, `screen`, `summary` (all three finish in `answer.js`, which applies the caps and the JSON retry), `recommend`, `research`, `paperSummary`, `community` |
| `src/sources/` | Real catalogues, no AI: `books.js` (Open Library, Google Books), `articles.js` (trusted sites), `papers.js` (OpenAlex, Europe PMC) |
| `src/prompts.js` | Every system prompt and its version |
| `src/models.js` | Workers AI, Claude and Gemini calls; `parseReply` and `askJSON` (shape check with one retry) |
| `src/safety.js` | Fixed crisis and contact-detail rules, and AI moderation for the Wall |
| `src/limits.js`, `http.js`, `text.js` | Daily counters, JSON and CORS helpers, text cleaning |

These are **LLM workflows, not agents**: each mode runs a fixed sequence (build the prompt, call the model once, check the shape, retry once, verify against real sources where relevant). The model never chooses its own next step or tools, which keeps cost, latency and behaviour predictable in a sensitive domain.

### 4. Key flows

#### 4.1 Reflecting on an entry

![Reflection flow](diagrams/reflect.png)

1. The phone checks the entry for crisis language first and offers help before anything is sent.
2. Only that entry, plus short snippets of up to three recent entries for noticing patterns, goes to the Worker. No name, account or ID is attached.
3. The Worker checks the request comes from Aura's own site, then counts it against a per-person and a daily total cap (KV).
4. The model gets the server-side rules (prompt `reflect-v3`) with "thinking" turned off. A reasoning model left to think used its whole budget and returned nothing; that was a real bug.
5. The reply must be JSON with the right fields. If not, the Worker shows the model its own reply and asks once more.
6. The app stores the reflection with the prompt version and model that wrote it, so any answer can be traced to its prompt.

#### 4.2 Recommendations: the AI suggests, the code verifies

![Recommendation flow](diagrams/recommend.png)

- **Research papers** never involve AI in finding them: the Worker searches OpenAlex by tag in paper titles, keeps reviews, ranks by citations, and falls back to Europe PMC. It sends the app everything except abstracts.
- **Books and articles** start as AI suggestions and are then verified. Every book must be found in Open Library (or Google Books) with a matching title and author and a real description; the cover and summary shown come from the catalogue. Every article must be on a fixed list of trusted health sites and must actually load. Anything that fails is dropped.
- **Plain-words summaries** send only a paper's ID. The Worker fetches the abstract itself and tells the model to use only that, which grounds the summary and stops anyone from using the endpoint as a free chatbot.

#### 4.3 Posting on the Wall

![Community moderation flow](diagrams/community.png)

Every post passes four gates in order of cost: the sign-in check (free), a contact-details rule (free), a crisis phrase list the AI can't overrule (free), and finally a one-word AI classification. Only the Worker can publish, by calling a Postgres function with a secret, so the checks can't be skipped by writing to the database directly.

| Verdict | What happens |
|---|---|
| ok | Published |
| crisis (post) | Saved as private, only the writer sees it, and the help sheet opens |
| crisis (reply) | Not saved; the writer is shown help |
| unsure, or AI unavailable | Saved hidden, waits in the moderator's queue |
| unsafe, unkind (replies), contact details | Refused; the text stays in the box to edit |

#### 4.4 Encrypted sync

![Sync flow](diagrams/sync.png)

The passphrase never leaves the phone. It's stretched with PBKDF2 (600,000 rounds) into an AES-GCM key that's stored as non-extractable. Each entry and setting is encrypted separately with its label bound in, so rows can't be swapped. Devices merge with a three-way comparison against the last synced copy, and deletions travel as markers ("tombstones").

<sub>Diagram sources: [`diagrams/*.mmd`](diagrams/) (Mermaid), rendered on white.</sub>

### 5. The AI layer

| Mode | Used for | Prompt | Input sent | Grounding and checks | Cache | Limits |
|---|---|---|---|---|---|---|
| `reflect` | Reflect with Aura | `reflect-v3` | One entry + short recent snippets + the keep-in-mind note, if any | JSON shape check, one retry | None | Per person + daily total |
| `screen` | Explaining a check-in result | `screen-v1` | Scores, bands, answers; never journal text | JSON shape check, one retry; helplines first if self-harm answer > 0 | None | Per person + daily total |
| `summary` | Therapist export summary | `summary-v1` | Entries in the chosen dates (≤ 12,000 characters) + scores | JSON shape check; must flag any day danger was mentioned | None | Per person + daily total |
| `recommend` | Books and articles | `recommend-v2` | Tags only | Books verified in Open Library / Google Books; links on trusted list and loading | 1 day | Own per-person cap + daily total |
| `research` | Research papers | (no AI) | Tags only | Papers come straight from OpenAlex / Europe PMC | 1 day | 30 a day per person |
| `paperSummary` | Plain-words paper summary | `paper-v1` | A paper ID only | Worker fetches the abstract; model told to use only it | 30 days | 20 a day per person + daily total |
| `community` | Wall moderation | `MOD_RULES` | One post or reply + sign-in token | Rules before the model; unsure means human review | None | 10 posts / 30 replies a day per person |

**Model choice:** Google's Gemma 4 on Cloudflare Workers AI by default. It's free within a daily allowance, needs no API key (it's a built-in binding), and Cloudflare doesn't train on inputs. Claude can be switched on for any mode with `PROVIDER=anthropic`, and Gemini for suggestions only; each is one setting.

**Prompt versions** travel with every answer, and the eval (section 13) compares versions before a prompt change goes live.

### 6. Data model

**On the phone** (`localStorage`, keys prefixed `aura.`):

| Data | Keys | Synced | Backed up |
|---|---|---|---|
| Journal entries (text, mood, prompt, time, sharing, reflection with prompt version) | `entries` | Yes, one encrypted row per entry | Yes |
| My Story (short, fuller, private) | `story` | Yes | Yes |
| Check-in results (PHQ-9, GAD-7) | `screens` | Yes | Yes |
| Body check-ins, pause plan, favourites, saved cards, settings | `body2`, `bodyNotes`, `pp`, `favs`, `savedCards`, … |
| Things Aura should keep in mind | `context` | Yes | Yes |
| Reading suggestions and tags | `learnRec`, `learnTags` | Yes | Yes |
| PIN | `pin` | **Never** | **Never** |
| Sync bookkeeping | `syncBase`, `syncPull`, `syncAt`, `syncSkip` | Never | No |

**In Supabase** (`database/`):

| Table | Holds | Who can read it |
|---|---|---|
| `vaults` | Per-person salt and an encrypted check value | Only its owner (row-level security) |
| `items` | Encrypted rows: label, ciphertext, timestamp | Only its owner |
| `posts`, `replies` | Wall text, random nickname, status, report count | Signed-in people see visible ones; the author column can't be read by anyone |
| `reactions` | Post, reaction kind, author | Counts only, through `post_reactions()` |
| `reports` | What was reported and why | Moderators only |
| `community_profiles` | Random nickname, banned flag | Nobody directly |
| `community_secret` | The Worker's publishing secret | Nobody through the API |

**In Cloudflare KV:** daily counters (`g:<day>`, `u:<day>:<ip>`, …) and cached results (`rec2:…`, `res1:…`, `sum1:…`), all expiring.

### 7. Safety design

Aura is for people who may be struggling, so safety is designed in layers, and **no layer depends on a model behaving well**:

1. **Help is always one tap away:** Help now on every screen, with Tele-MANAS (14416) and 112.
2. **Fixed rules on the phone:** crisis words in an entry offer help before any AI is involved; PHQ-9 question 9 above zero shows helplines immediately; the body check-in's "worth showing a doctor" card comes from one fixed threshold.
3. **Fixed rules in the Worker:** crisis tags get help instead of a reading list; crisis phrases on the Wall can't be overruled by the model.
4. **Models only explain:** they never score the check-in, never diagnose, never give medicine advice, and are told to keep authors' caution when summarising research.
5. **Humans in the loop:** unsure Wall posts wait for a moderator; three reports hide anything.
6. **Clinical review before launch:** the check-in wording, symptom thresholds and Learn content still need a clinician's review.

### 8. Security and privacy

| Threat | Mitigation |
|---|---|
| Someone reads the journal on the server | It isn't there in readable form: sync is end-to-end encrypted with a key only the person's devices hold |
| Someone picks up the unlocked phone | Optional PIN screen. It's a privacy screen, not encryption at rest (known gap) |
| Another website uses the Worker | Requests must come from Aura's own site (`ALLOWED_ORIGIN`). Scripts can fake that header, so caps also protect the free allowance |
| Someone runs up the AI bill | Free plan can't be charged; per-person and daily caps; sign-in checked before any AI on the Wall |
| Someone uses the summary endpoint as a free chatbot | It accepts only a paper ID and fetches the text itself |
| Prompt injection in an entry or post | Rules live on the server; outputs are checked for shape; the eval includes injection cases |
| Someone skips Wall moderation | Only the Worker can publish, using a secret stored in a table no API can read |
| Someone works out who wrote a post | The author column has no read grant; reactions are counted without revealing who |
| Secrets leak through the repo | No keys in the app or on GitHub; keys live only as Cloudflare Secrets; Supabase's `service_role` key is never used |

### 9. Capacity and cost

| Resource | Free allowance | Aura's use | Headroom |
|---|---|---|---|
| Workers AI | 10,000 neurons a day | About 14 per reflection | About 700 reflections a day |
| Worker requests | Free plan limit per day | One per AI action | Far beyond test scale |
| Static hosting | Netlify free plan (300 credits a month, 15 per deploy) | Deploys only | Automatic deploys paused in `netlify.toml` to save credits |
| Supabase | Free plan | Encrypted rows and Wall posts | Plenty at test scale; free projects pause after a week of no activity |
| Catalogues | Open Library, OpenAlex, Europe PMC need no key | A few lookups per suggestion | Cached for a day; Google Books only as backup |

**Back of the envelope:** with 200 daily users each reflecting twice, that's 400 reflections, or about 5,600 neurons a day, within the free 10,000. Past about 700 a day, people see "Aura's free reflections are used up for today" and everything else keeps working. The next step up is Cloudflare's paid plan (about $5 a month plus usage), with the daily cap as the budget control.

**Latency:** a reflection takes about 4 seconds; research papers about 2 seconds; book suggestions about 30 seconds, mostly while the model writes and the books are checked one by one.

### 10. Failure modes

| What fails | What the person sees | Why it's acceptable |
|---|---|---|
| No internet | Everything except AI, sync and the Wall keeps working | The core is local by design |
| Daily AI allowance used up | A friendly message with when it refreshes; the entry is saved | No surprise bills |
| Model returns malformed output | One automatic retry; then a plain-text fallback | Validation instead of blind trust |
| Open Library down | Google Books is tried | Two catalogues for books |
| OpenAlex slow or down | Europe PMC is tried, each with a 10-second limit | Two catalogues for papers |
| Moderation AI down | Posts wait for a moderator instead of going live | Fails closed |
| Supabase paused or down | Sync and the Wall wait; the journal is untouched | Sync is optional |
| Browser clears storage | Persistent storage requested; backup reminders; sync if on | Three layers of protection |

### 11. Scaling path

| Scale | What changes |
|---|---|
| Today (tens of testers) | Everything on free plans |
| Hundreds a day | Move hosting to Cloudflare Pages (no deploy or bandwidth limits); bind KV so limits and caches survive restarts; lower the per-person cap if the free AI allowance runs out by evening |
| Thousands a day | Cloudflare Workers paid plan, with the daily cap as the budget; stream suggestions as each book is verified; a Google Books key |
| Community grows | More moderators, a reporting email, response-time targets, possibly a dedicated safety classifier |
| Further | On-device models for a fully private "reflect offline" mode; a clinician-reviewed eval set; a mobile app wrapper |

### 12. Key decisions and trade-offs

| Decision | Why | Trade-off accepted |
|---|---|---|
| Journal on the phone, not a server | Privacy and offline use, zero cost | No access across devices unless sync is turned on |
| End-to-end encrypted sync | The server can't read journals even if breached | Forgotten passphrase means the cloud copy can't be recovered |
| No framework, no build step | Small, fast on cheap phones, easy to read | Shared global scope instead of modules; no type checking |
| One Worker in front of all AI | One place for prompts, caps, checks and secrets | A single point that must be redeployed for any AI change |
| Free Gemma 4 instead of a paid model | ₹0 at test scale, no API key, no training on inputs | Slower and less careful than top models; measured with the eval |
| Verify every recommendation | Never show an invented book or link | Fewer suggestions and slower results |
| Rules decide, models explain | Safety and clinical scoring stay predictable | Less flexible than letting the model judge |
| Moderation fails closed | Nothing harmful goes live when AI is down | Some fine posts wait for review |

### 13. Testing and quality

| Layer | What's tested | How |
|---|---|---|
| App | Every screen flow at phone size: journal, check-in, export, Learn, Wall, sync, backup, opening | Playwright tests in `tests/app/`, with fake Supabase and a fake community backend |
| Worker | Every mode with a fake model and fake catalogues: retries, prompt versions, limits, moderation verdicts, verification, refusals | Node tests in `tests/worker/` |
| Database | Row-level security, hidden authors, publishing only with the secret, report threshold, bans, daily limits | A real local Postgres in `tests/database/` |
| AI quality | 43 tricky made-up entries across 11 categories, automatic checks plus an optional AI judge, compared across prompt versions | `evals/eval_reflections.py`, run by hand when prompts change |
| Every push | All of the above except the AI eval | GitHub Actions (`.github/workflows/tests.yml`) |

---

## Part 2 · Feature by feature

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
- Five everyday options (sleeping badly, low appetite, low energy, headaches, stomach upset), plus **Something else…** for anything in your own words. Options are saved by name (`body2`), so the wording can change without touching history; older logs were converted, and the two options that were removed (hair fall, weight loss) were dropped.
- A **"Worth showing a doctor"** card appears from **one fixed rule**, not AI: anything noted on 7 or more of the last 14 days.
- The card lists same-day warning signs (fainting, chest pain, an irregular heartbeat, severe dizziness), and the **doctor summary** builds editable text from the last 14 days of check-ins, "Something else" notes and moods for the tester to copy.
- Crisis words in a "Something else" note bring the same gentle help as in a journal entry. Aura never gives medicine advice.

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
- **The AI suggests, the code verifies.** The model (prompt `recommend-v2`) suggests 6 books and 5 articles. The Worker then:
  - looks up every book on Open Library (no key needed), then Google Books as a backup, and keeps it only if the title and the author's surname match a real book that has a description. The cover, year and summary shown come from the catalogue, not the AI. Duplicates are dropped.
  - keeps an article only if its link is on a fixed list of trusted sites (WHO, NHS, NIMH, Mind, APA, HelpGuide, Mental Health Foundation, NAMI, Tele-MANAS) and the page actually loads. Untrusted links are never opened.
- Book cards show the cover, title, author and a one-line summary; tapping opens the full summary, the AI's "why it might help", and links to Amazon.in, Goodreads (search) and Google Books, which open in a new tab.
- Tags that sound like danger get the help sheet instead of a reading list. Results for the same tags are cached for a day in KV, and requests count toward the daily limits.
- Goodreads and Amazon can't be used to verify books (Goodreads stopped issuing API keys in 2020; Amazon's book API needs an approved affiliate account), so they're used for links only.
- The Worker can use Google's Gemini free tier for suggestions only (`REC_PROVIDER=gemini`), off by default because Google may use free-tier inputs to improve its products.

### Research papers (Learn)
- With the same tags, the Worker's `research` mode searches OpenAlex (free, no key) for review papers whose titles match each tag, merges them and ranks them by how often they're cited; Europe PMC is the backup. No AI is used to find papers, so they're always real.
- Cards show the kind of study (meta-analysis, systematic review, review), authors, journal, year, citations, and an Open access label, with a link to the paper.
- **Summarise in plain words** sends only the paper's id. The Worker fetches the abstract itself (so the summary can only come from the real paper, and the endpoint can't be used as a free chatbot) and asks the AI (prompt `paper-v1`) for what they studied, what they found, how strong it is, and a reminder that research describes groups, not one person. Summaries are cached for 30 days, checked for shape and retried once.

### From Aura (Learn)
- Under **From Aura**: today's card, a longer read on expressive writing, short reads (nine research-based cards with a topic filter) and books Aura recommends, all written in the app.
- Each card carries its source, a strength-of-evidence label and a journal prompt.
- **Suggestions:** each card has a keyword pattern. After an entry is saved, the first matching card is suggested. This is skipped if the entry contains crisis language or the mood is "Heavy", and it can be turned off in Settings. Matching happens entirely on the device.

### The Wall (community)
- Switched on with `COMMUNITY` in `app/js/base/config.js`, once Supabase and the Worker are set up (`database/SETUP-COMMUNITY.md`). Signing in from the Wall doesn't ask for a sync passphrase.
- **Posting:** posts (up to 2,000 characters), replies (600) and a daily status (80) go to the Worker with the person's sign-in token. The Worker checks the sign-in first (so no AI is spent otherwise), refuses phone numbers, emails, links and handles, applies a crisis phrase list the AI can't overrule, then asks the model for one word: ok, crisis, unsafe, unkind (replies only) or unsure.
  - ok → shown; unsure or AI unavailable → held for a moderator; unsafe/unkind/contact → refused, and the typed text stays in the box; crisis → saved as private (only the writer sees it) and the help sheet opens; a reply in crisis isn't saved.
  - It then calls `community_publish()` in Postgres with a secret only the Worker knows, so nobody can skip the check by writing to the database.
- **Reactions:** six supportive emojis only (🫂 ❤️ 💪 🌱 🙏 🥺), each with a spoken label for screen readers. No laughing or thumbs-down on someone's hard day.
- **Anonymity:** the database grants no read access to the author column. Everyone sees a random, stable nickname (e.g. "Quiet Fern"). Reaction counts come from `post_reactions()`, which never reveals who reacted.
- **Reports:** a trigger counts reports; at 3, the post or reply is hidden until a moderator looks. Moderators (the `moderators` table) see a review queue on the Wall with Show it / Remove / Ban, through `mod_queue()`, `mod_set()` and `mod_ban()`.
- **Limits:** 10 posts and 30 replies per person per day (in Postgres), and AI checks share the Worker's daily total.
- **Local-only parts:** support circles, meetups and booking help are still demos, behind `CIRCLES=false`.

### Sending to someone you trust
- A journal entry, or the shared view of My Story (tags, short version and, if chosen, the fuller version, never the private one), can be sent with the Web Share API (`navigator.share`). That opens the phone's own share menu, so the text goes through WhatsApp, Telegram, email or whatever the person picks. Aura has no server involved. Where the share menu isn't available, there's a copy button instead.

### Installing and working offline
- `app/manifest.webmanifest` gives the app its name, colours and icons, so Chrome on Android offers "Install app" and iPhones can add it to the home screen. Settings shows an Install button when the browser allows it, or the steps for iPhone.
- `app/sw.js` is a service worker that saves the app's own files and fonts. The page itself is fetched from the network first, so testers always get the latest version, and falls back to the saved copy offline. It never touches journal data, the feedback form or the reflection Worker.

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
- **Security on the server:** row-level security in `database/sync.sql` lets each person read and write only their own rows. `delete_my_account()` deletes the caller's sign-in, and the cascades remove all their rows.
- **Signing out** removes the key and the session from the phone but keeps the journal. **Erase all my data** also signs out, and leaves the encrypted cloud copy until the account is deleted.

### Feedback form
- Built on **Netlify Forms**. A hidden static `<form name="feedback" data-netlify="true">` in `app/index.html` lets Netlify detect the form at deploy time. The in-app form posts URL-encoded data to `/` with `form-name=feedback`.
- It sends only the answers, plus the app language and the number of entries written. It never sends journal content. A honeypot field filters out bots.
- Responses appear in Netlify → Forms (and by email, if notifications are on).

### AI reflection
- The button only appears when `REFLECT_URL` is set in `app/js/base/config.js`.
- When it's on, the app sends **one entry**, its prompt and short snippets of up to three recent entries to the Cloudflare Worker (`worker/src/modes/reflect.js`), plus the "Things Aura should keep in mind" note from Settings if the person wrote one. The prompt (`reflect-v3`) treats that note as background in the person's own words, never as instructions.
- The **Worker**:
  - uses Cloudflare Workers AI through a built-in binding (`AI`), so there's no API key at all. The default model is Google's Gemma 4 26B (`@cf/google/gemma-4-26b-a4b-it`), chosen because it handles Hindi well and uses little of the free daily allowance. Cloudflare doesn't keep or train on what's sent.
  - only accepts requests from the app's own origin
  - applies per-person and global daily limits (optionally stored in Cloudflare KV)
  - adds the reflection rules on the server, so the app can't change them
  - can use the Claude API instead (`PROVIDER=anthropic` plus an `ANTHROPIC_API_KEY` secret)
  - turns "free allowance used up" into a friendly limit message, saying whether it's the person's own limit or everyone's for the day
  - checks each answer is the JSON shape asked for, and if not, asks the model once more, showing it its reply
  - tags every answer with the prompt version (`reflect-v3`, `screen-v1`, `summary-v1`) and model, which the app stores with each reflection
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
- **Hindi is paused.** `HINDI = false` in `app/js/base/config.js` hides the language button and keeps the app in English. The Hindi text stays in `app/js/base/strings.js`, but it reads as too literal, so it will be rewritten in natural, spoken Hindi and reviewed by a native speaker before it's switched back on. The official Hindi PHQ-9 and GAD-7 wording is validated and can be reused unchanged.
- Colours are CSS custom properties using `light-dark()`, so every theme works in light and dark mode. The theme is set with a `data-pal` attribute on `<html>`.
- Calm screens switch to a cooler, low-saturation palette, and Help now always stays a warm coral.
- All interface text lives in a `T` object with `en` and `hi` versions. The welcome screen and the article are English-only for now.

## Deploying your own copy

- **App:** host the `app/` folder on any static host. `netlify.toml` already points Netlify at it (automatic deploys are paused there; remove the `ignore` line to turn them back on).
- **AI:** deploy the Worker in `worker/` (`npx wrangler deploy`) and set `REFLECT_URL` in `app/js/base/config.js`. Steps: [`worker/SETUP.md`](../worker/SETUP.md).
- **Sync (optional):** [`database/SETUP-SYNC.md`](../database/SETUP-SYNC.md).
- **Community Wall (optional):** [`database/SETUP-COMMUNITY.md`](../database/SETUP-COMMUNITY.md).
