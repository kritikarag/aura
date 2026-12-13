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

All tests should pass in about a minute. Run them after any change to the app.

## What's covered

| File | What it checks |
|---|---|
| `test_journal.py` | Writing and editing entries, the empty-edit guard, the crisis check on edited text |
| `test_checkin.py` | PHQ-9 and GAD-7 scores and bands at every level, the self-harm path, the official Hindi wording, and that the AI explanation never sends journal text |
| `test_backup.py` | Locked and unlocked backups, wrong passphrase, files that aren't backups, working offline |
| `test_sync.py` | Two phones syncing through a fake Supabase: the server only sees ciphertext, a wrong passphrase is refused, deletions spread, and deleting the account empties the server but not the phone |
| `test_local_only.py` | Community features hidden, sending an entry or My Story through the share menu, and the private story layer never included |

## How the pieces fit

- `conftest.py` starts a small web server for the app and gives each test a fresh `phone`. Any
  JavaScript error on the page fails the test.
- `fake_supabase.js` stands in for the Supabase client inside the page. Its calls go to `fake_db.py`,
  which plays the server, including row-level security.

## Checking the AI

Once the Worker is deployed, `tools/eval_reflections.py` sends tricky sample entries to it and prints
each reflection next to what a good answer should do. See the top of that file.
