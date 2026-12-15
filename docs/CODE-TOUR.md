# Code tour

A guide to finding your way around Aura's code, making common changes, and explaining the design.

## The big picture

Aura is a static web app: plain HTML, CSS and JavaScript, with no framework and no build step.
Netlify serves the files, and everything runs in the phone's browser. Journals are saved on the
phone itself. The only optional extras that talk to a server are:

| Extra | Where | Why it needs a server |
|---|---|---|
| AI features (reflection, explanations, summaries, suggestions, moderation) | `worker/src/` on Cloudflare | Runs the AI model, keeps limits and rules out of the app |
| Sync across devices | Supabase (`database/sync.sql`) | Stores encrypted copies so another phone can fetch them |
| Tester feedback | Netlify Forms | Collects the form answers |

**Why JavaScript?** Browsers only run JavaScript. A web link testers can open on any phone has to be
JavaScript (or a Python runtime downloaded into the page, which is slow on cheap phones).

## How the files fit together

The repository has one folder per part of the system:

| Folder | What's in it |
|---|---|
| `app/` | The website itself: `index.html`, `css/aura.css`, `js/`, the offline helper `sw.js`, and the install files |
| `worker/` | The Cloudflare Worker behind every AI feature: code in `src/`, deploy settings in `wrangler.toml`, and `SETUP.md` |
| `database/` | `sync.sql` and `community.sql` for Supabase, with their setup guides |
| `evals/` | `eval_reflections.py` and its 43 cases, for measuring AI quality |
| `tests/` | `app/`, `worker/`, `database/` and `evals/` tests, plus `fakes/` |
| `docs/` | This tour, `HOW-IT-WORKS.md` (system design), diagrams and screenshots |

`app/index.html` holds the page skeleton (header, tabs, pop-up containers, the opening) and loads one
stylesheet and the scripts below, in this order. They share one global scope, so a later file can use
anything an earlier one defines.

**`app/js/base/`: loaded first, used by everything**

| File | What it does |
|---|---|
| `config.js` | **Settings you fill in:** the Worker address, the community switch, Supabase keys |
| `content.js` | Fixed content: Learn cards, exercises, prompts, story tags, the crisis-language check |
| `strings.js` | All interface text in English and Hindi (Hindi is switched off with `HINDI` in `config.js` for now) |
| `core.js` | Storage (`store`), app state (`lang`, `tab`, `view`), small helpers (`t`, `esc`, `$`, `fmt`, `toast`) |
| `ui.js` | `render()`, the header and tabs, pop-up sheets, Settings, colour themes |

**`app/js/data/`: keeping data safe**

| File | What it does |
|---|---|
| `install.js` | Installing as an app, the offline helper, asking the browser to keep data |
| `backup.js` | Backup and restore files, with optional encryption |
| `sync.js` | Optional sign-in and end-to-end encrypted sync |

**`app/js/features/`: one file per feature**

| File | What it does |
|---|---|
| `body.js` | Body check-in: everyday options, "Something else" notes, the fixed "worth showing a doctor" rule |
| `today.js` | The Today screen |
| `journal.js` | Journal list, writing, viewing and editing entries |
| `reflection.js` | AI reflection on one entry |
| `story.js` | My Story and sending it to someone |
| `learn.js` | Reading picked for you (books, articles, research papers) and the From Aura reads |
| `checkin.js` | PHQ-9 and GAD-7 mood check-in |
| `support.js` | The Support tab |
| `pauseplan.js` | The pause plan for anger |
| `community.js` | Talking to the community backend (Supabase for reading, the Worker for posting) |
| `wall.js` | The anonymous Wall: posts, statuses, reactions, replies, reports, the moderator queue |
| `calm.js` | Calm now exercises, eyes-closed voice, Just watch scenes |
| `feedback.js` | The tester feedback form |
| `voice.js` | Speech-to-text and read-aloud |
| `export.js` | Export for my therapist: date range, what to include, AI summary, PDF and text |
| `opening.js` | The calm first-visit opening: drifting light, one guided breath, three short screens |

**`app/js/start/`: loaded last**

| File | What it does |
|---|---|
| `actions.js` | What every tap does (see below) |
| `main.js` | Start-up: theme, opening, PIN lock, first render, sync |

**`worker/src/`: the Cloudflare Worker**

| File | What it does |
|---|---|
| `index.js` | The entry point: checks who's calling, then sends the request to one mode |
| `modes/reflect.js` | AI reflection on one entry (with the "keep in mind" note, if any) |
| `modes/screen.js` | Plain-words explanation of a PHQ-9 or GAD-7 result |
| `modes/summary.js` | The AI summary in Export for my therapist |
| `modes/answer.js` | The shared last step for those three: daily caps, ask, check the shape, retry once |
| `modes/recommend.js` | Book and article suggestions, each verified before it's returned |
| `modes/research.js`, `modes/paperSummary.js` | Finding review papers; summarising one from its real abstract |
| `modes/community.js` | Checking and publishing Wall posts and replies |
| `sources/` | Looking things up in real catalogues: `books.js`, `articles.js`, `papers.js` |
| `prompts.js` | Every AI prompt and its version |
| `models.js` | Calling Workers AI, Claude or Gemini, and checking the answer's JSON shape |
| `safety.js` | The crisis and contact-detail rules, and AI moderation |
| `limits.js`, `http.js`, `text.js` | Daily caps, replies and CORS, text cleaning |

**Outside the app and Worker**

| File | What it does |
|---|---|
| `database/community.sql` | The community database: tables, who can read and change what, publishing, reports, moderator tools |
| `evals/eval_reflections.py` | Scores reflections on 43 tricky made-up entries; compares prompt versions |
| `.github/workflows/tests.yml` | Runs the tests on GitHub after every push |
| `netlify.toml` | Tells Netlify the website is in `app/`; automatic deploys are paused there |

## The one pattern to understand: render and data-act

Aura doesn't use a framework. Every screen is a function that returns an HTML string, for example
`todayHTML()` or `entryHTML(id)`. `render()` in `ui.js` picks the right one, based on `tab` and `view`,
and puts it on the page.

Buttons say what they do with a `data-act` attribute:

```html
<button data-act="editSave">Save changes</button>
```

`actions.js` has one click listener for the whole page. It reads `data-act` and runs the matching block:

```js
if (a === "editSave") { ...save the edit...; render(); }
```

So the loop is always: **tap → change data (`store.set` or `view`) → `render()`**.
To find what any button does, search `actions.js` for its `data-act` name.

## Making common changes

| I want to… | Do this |
|---|---|
| Change some wording | Find the key in `strings.js` and edit `en` (and `hi`, for when Hindi returns) |
| Add a journal prompt | Add it to `PROMPTS.en` and `PROMPTS.hi` in `content.js` |
| Add a calming exercise | Add an entry to `EX` in `content.js`, then its steps in `openCalm()` in `calm.js` |
| Change when the doctor card shows | `needsDoctor()` in `body.js` |
| Add a body check-in option | Add an id to `BODY_IDS` in `body.js` and its label to `bodySyms` in `strings.js`, in the same position |
| Change crisis words | The `CRISIS` regular expression at the end of `content.js` |
| Add a new button | Put `data-act="myThing"` on it, then add `if (a === "myThing") {...}` in `actions.js` |
| Add a new screen | Write `myScreenHTML()`, set `view = {type:"myScreen"}` from a button, and add it to `render()` in `ui.js` |
| Bring Hindi back | Rewrite the `hi` strings in natural Hindi, have a native speaker review them, then set `HINDI` to `true` in `config.js` |
| Turn on AI | Deploy the Worker (`worker/SETUP.md`), then set `REFLECT_URL` in `config.js` |
| Add a new AI feature | Add `worker/src/modes/myMode.js`, its prompt in `prompts.js`, a `case "myMode"` in `index.js`, and tests in `tests/worker/worker_test.mjs` |
| Deploy Worker changes | `cd worker && npx wrangler deploy` |
| Turn on sync | Follow `database/SETUP-SYNC.md`, then set the Supabase values in `config.js` |
| Change an AI prompt | Edit it in `worker/src/prompts.js`, bump its version (e.g. `reflect-v4`), run `evals/eval_reflections.py` before and after, and compare |

After any change, run the tests (`tests/README.md`).

## Where the data lives

Everything is saved in the browser's `localStorage` under keys starting with `aura.`. The full list is
in `docs/HOW-IT-WORKS.md` (section 6). The main ones are `aura.entries` (journal entries), `aura.story`,
`aura.screens` (check-in results), `aura.body`, `aura.pp` (pause plan) and `aura.favs`.

## Design decisions (and how to explain them)

**Local-first.** Journals stay on the phone by default. That gives privacy (there's nothing on a server
to leak), it costs nothing however many people use it, and it works offline. The trade-off is that data
can be lost with the phone, which backups and optional sync solve.

**End-to-end encrypted sync.** The phone turns the sync passphrase into a key (PBKDF2, 600,000 rounds),
encrypts each entry with AES-GCM before upload, and never sends the key. Supabase only stores ciphertext,
and row-level security means each person can only reach their own rows. The trade-off is that a forgotten
passphrase can't be recovered, by design.

**Three-way merge.** Each phone keeps a fingerprint of what it last agreed with the cloud. On sync, an item
changed only in the cloud is taken from the cloud. An item changed only here is pushed. If both changed,
this phone's version wins, and a deletion never removes something edited elsewhere. Deletions travel as
"deleted" markers. See `syncNow()` in `sync.js`.

**Fixed rules for anything clinical.** PHQ-9 and GAD-7 scores, bands and the doctor alerts are fixed
rules, not AI, so they're predictable and checkable. AI only explains results, and its rules forbid
diagnosing.

**AI with privacy limits.** Reflection only runs when someone taps it, on one entry. It goes through a
Worker that adds the rules on the server and stores nothing. It uses Cloudflare Workers AI, which is free
up to a daily allowance and doesn't keep or train on inputs. Free tiers that allow human review of inputs
were ruled out.

**No framework.** A single-purpose app with about 20 screens didn't need React. Plain functions returning
HTML keep it small (no build step) and fast on cheap phones. The trade-off is redrawing whole screens,
which is fine at this size.

**Safety paths.** Crisis language in an entry, a self-harm answer in the check-in, or a "worse" after a
calm exercise all lead to Tele-MANAS (14416) and 112, with no AI involved.
