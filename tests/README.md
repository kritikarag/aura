# Tests

Four kinds of tests, one folder each:

- `app/`: browser tests in Python. Each opens the real app in a headless Chrome sized like a phone and taps through it the way a person would.
- `worker/`: the Cloudflare Worker, run with Node against a fake AI and fake catalogues.
- `database/`: the community database rules, on a real local Postgres.
- `evals/`: checks that the AI eval's own automatic checks work.

## Run them

```bash
pip install -r requirements-dev.txt
python -m playwright install chromium
python -m pytest -q          # from the repository root; settings are in pytest.ini
```

All tests should pass in a few minutes. Run them after any change to the app.

## What's covered

| File | What it checks |
|---|---|
| `app/test_journal.py` | Writing and editing entries, the empty-edit guard, the crisis check on edited text |
| `app/test_checkin.py` | PHQ-9 and GAD-7 scores and bands at every level, the self-harm path, the official Hindi wording, and that the AI explanation never sends journal text |
| `app/test_backup.py` | Locked and unlocked backups, wrong passphrase, files that aren't backups, working offline |
| `app/test_sync.py` | Two phones syncing through a fake Supabase: the server only sees ciphertext, a wrong passphrase is refused, deletions spread, and deleting the account empties the server but not the phone |
| `app/test_local_only.py` | Community features hidden, sending an entry or My Story through the share menu, and the private story layer never included |
| `app/test_opening.py` | The calm opening leads into the app and shows only once |
| `app/test_export.py` | Export: date ranges, what's included, the PDF page, and that the AI summary sends only the chosen days |
| `app/test_wall.py` | The Wall on a fake backend: posting, nicknames, refused contact details (text kept), crisis posts kept private with help shown, statuses, reactions, kind and unkind replies, reports and the moderator queue, sharing an entry, the names warning |
| `database/test_community_sql.py` | The real database rules on a local Postgres: posting only through the Worker's secret, authors never readable, private crisis posts, anonymous reaction counts, 3 reports hide, moderator tools, bans, daily limits (skipped without Postgres) |
| `worker/test_worker.py` | Runs `worker/worker_test.mjs`: the Worker (`worker/src`) with a fake AI, fake Supabase and fake catalogues (retry, prompt versions, the keep-in-mind note, limits, eval key, every moderation outcome, verified books, research papers) |
| `evals/test_eval_checks.py` | The eval's automatic checks catch what they claim to |
| `app/test_body.py` | Body check-in: only everyday options, saving by name, "Something else" notes and their crisis check, old logs converted, the 7-of-14-days doctor rule and notes in the doctor summary |
| `app/test_keep_in_mind.py` | The keep-in-mind note: saved in Settings, sent only with a reflection, cleared, crisis words bring help |
| `app/test_learn.py` | Reading picked for you: tags, only tags sent, cover cards, the book sheet and its store links, research cards and plain-words summaries, crisis tags, no Worker; export from My Story |

## How the pieces fit

- `conftest.py` starts a small web server for the app and gives each test a fresh `phone`. Any
  JavaScript error on the page fails the test.
- `fakes/fake_supabase.js` stands in for the Supabase client inside the page. Its calls go to `fakes/fake_db.py`,
  which plays the server, including row-level security.
- `fakes/fake_community.js` stands in for the community backend, copying its rules closely enough to test
  the Wall's screens. `database/supabase_stub.sql` stands in for Supabase's sign-in system on plain Postgres.
- No test ever calls the real AI Worker: reflection is off unless a test points it at a mock.

## Checking the AI

Once the Worker is deployed, `evals/eval_reflections.py` sends 43 tricky made-up entries to it, runs
automatic checks on each reflection (valid shape, no diagnosis, helpline when there's danger, "your part"
only when it fits), optionally has a second AI score it, and saves a scorecard. `--compare` puts two runs
side by side. It runs by hand, not on every push, so it never uses up people's daily reflections.
