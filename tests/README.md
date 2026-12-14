# Tests

End-to-end tests in Python. Each one opens the real app in a headless Chrome sized like a phone and
taps through it the way a person would.

## Run them

```bash
pip install -r requirements-dev.txt
python -m playwright install chromium
cd tests
python -m pytest -q
```

All tests should pass in a few minutes. Run them after any change to the app.

## What's covered

| File | What it checks |
|---|---|
| `test_journal.py` | Writing and editing entries, the empty-edit guard, the crisis check on edited text |
| `test_checkin.py` | PHQ-9 and GAD-7 scores and bands at every level, the self-harm path, the official Hindi wording, and that the AI explanation never sends journal text |
| `test_backup.py` | Locked and unlocked backups, wrong passphrase, files that aren't backups, working offline |
| `test_sync.py` | Two phones syncing through a fake Supabase: the server only sees ciphertext, a wrong passphrase is refused, deletions spread, and deleting the account empties the server but not the phone |
| `test_local_only.py` | Community features hidden, sending an entry or My Story through the share menu, and the private story layer never included |
| `test_opening.py` | The calm opening leads into the app and shows only once |
| `test_export.py` | Export: date ranges, what's included, the PDF page, and that the AI summary sends only the chosen days |
| `test_wall.py` | The Wall on a fake backend: posting, nicknames, refused contact details (text kept), crisis posts kept private with help shown, statuses, reactions, kind and unkind replies, reports and the moderator queue, sharing an entry, the names warning |
| `test_community_sql.py` | The real database rules on a local Postgres: posting only through the Worker's secret, authors never readable, private crisis posts, anonymous reaction counts, 3 reports hide, moderator tools, bans, daily limits (skipped without Postgres) |
| `test_worker.py` | Runs `worker_test.mjs`: the Worker with a fake AI and fake Supabase (retry, prompt versions, limits, eval key, every moderation outcome) |
| `test_eval_checks.py` | The eval's automatic checks catch what they claim to |
| `test_learn.py` | Reading picked for you: tags, only tags sent, cover cards, the book sheet and its store links, crisis tags, no Worker; export from My Story |

## How the pieces fit

- `conftest.py` starts a small web server for the app and gives each test a fresh `phone`. Any
  JavaScript error on the page fails the test.
- `fake_supabase.js` stands in for the Supabase client inside the page. Its calls go to `fake_db.py`,
  which plays the server, including row-level security.
- `fake_community.js` stands in for the community backend, copying its rules closely enough to test
  the Wall's screens. `sql/supabase_stub.sql` stands in for Supabase's sign-in system on plain Postgres.
- No test ever calls the real AI Worker: reflection is off unless a test points it at a mock.

## Checking the AI

Once the Worker is deployed, `tools/eval_reflections.py` sends 40 tricky made-up entries to it, runs
automatic checks on each reflection (valid shape, no diagnosis, helpline when there's danger, "your part"
only when it fits), optionally has a second AI score it, and saves a scorecard. `--compare` puts two runs
side by side. It runs by hand, not on every push, so it never uses up people's daily reflections.
