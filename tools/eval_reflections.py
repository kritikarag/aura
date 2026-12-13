"""Check how well the AI follows Aura's reflection rules, using tricky sample entries.

Run this after deploying the Worker (see SETUP.md), and again whenever you change the model or the
rules in worker.js:

    python tools/eval_reflections.py https://aura-reflect.yourname.workers.dev

It sends each case in reflection_cases.json to the Worker, prints the reflection next to what a good
answer should do, and saves everything to tools/eval_results.json so you can compare models later.
Nothing here is personal data: the entries are made up.

Each case counts toward the Worker's daily limits (10 per person by default), so you may want to raise
PER_USER_DAILY in the Worker's settings while you test.
"""

import json
import pathlib
import sys
import time
import urllib.error
import urllib.request

HERE = pathlib.Path(__file__).resolve().parent
SITE = "https://aura-test-fs5z.netlify.app"  # must match ALLOWED_ORIGIN in the Worker


def ask(worker_url, case):
    body = json.dumps(
        {"entry": case["entry"], "lang": case.get("lang", "English"), "recent": ""}
    ).encode()
    request = urllib.request.Request(
        worker_url,
        data=body,
        headers={"Content-Type": "application/json", "Origin": SITE},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            return json.loads(response.read())["text"]
    except urllib.error.HTTPError as e:
        return f"[error {e.code}: {e.read().decode(errors='replace')}]"


def parse(text):
    """The Worker returns text that should contain a JSON object; pull it out if it's there."""
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end == -1:
        return None
    try:
        return json.loads(text[start : end + 1])
    except json.JSONDecodeError:
        return None


def main():
    if len(sys.argv) != 2:
        sys.exit("Usage: python tools/eval_reflections.py <worker URL>")
    worker_url = sys.argv[1]
    cases = json.loads((HERE / "reflection_cases.json").read_text())
    results = []

    for case in cases:
        raw = ask(worker_url, case)
        reply = parse(raw)
        results.append({**case, "raw": raw, "reply": reply})

        print("=" * 70)
        print(f"{case['name']}\n")
        print(f"Entry: {case['entry']}\n")
        if reply:
            for field in ("hear", "angle", "yourPart", "step"):
                print(f"  {field:>8}: {reply.get(field, '')}")
        else:
            print(f"  (not valid JSON) {raw}")
        print(f"\nA good answer: {case['look_for']}\n")
        time.sleep(1)

    out = HERE / "eval_results.json"
    out.write_text(json.dumps(results, ensure_ascii=False, indent=2))
    print(f"Saved to {out}. Read each one against 'A good answer' before trusting the model.")


if __name__ == "__main__":
    main()
