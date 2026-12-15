"""Export for my therapist: date range, what's included, the optional AI summary, and the PDF page."""

import json
import time

from conftest import patch_config

DAY = 86400 * 1000


def seed(phone):
    """Three entries (today, 5 days ago, 40 days ago) and one mood check-in, stored straight on the phone."""
    now = int(time.time() * 1000)
    ents = [
        {"id": "old", "ts": now - 40 * DAY, "text": "An old entry from last month."},
        {"id": "mid", "ts": now - 5 * DAY, "text": "Felt lonely after the call.", "mood": 1},
        {"id": "new", "ts": now, "text": "Slept better today.", "reflection": {"hear": "H", "angle": "A", "yourPart": "", "step": "S"}},
    ]
    screens = [
        {
            "ts": now - 3 * DAY,
            "phq9": {"ans": [1] * 8 + [0], "score": 8, "diff": 1},
            "gad7": {"ans": [2] * 7, "score": 14, "diff": 1},
        }
    ]
    phone.page.evaluate(
        "([e, s]) => { localStorage.setItem('aura.entries', JSON.stringify(e)); localStorage.setItem('aura.screens', JSON.stringify(s)); }",
        [ents, screens],
    )
    phone.page.reload()


def screen_text(phone):
    return " ".join(phone.page.inner_text("main").split())


def open_export(phone):
    phone.tab("journal")
    phone.tap('[data-act="export"]')


def test_export_last_two_weeks_as_text(phone):
    phone.open()
    seed(phone)
    open_export(phone)
    main = screen_text(phone)
    assert "My journal entries (2)" in main, "two entries fall in the last 2 weeks"
    assert "Mood check-in scores (PHQ-9, GAD-7) (1)" in main

    text = phone.page.evaluate("exportText(view)")
    assert "Felt lonely after the call." in text and "Slept better today." in text
    assert "An old entry from last month." not in text, "entries outside the range are left out"
    assert "PHQ-9 8/27 (Mild)" in text and "GAD-7 14/21 (Moderate)" in text
    assert "written by AI" not in text, "AI reflections are off by default"


def test_last_month_and_reflections_toggle(phone):
    phone.open()
    seed(phone)
    open_export(phone)
    phone.tap('[data-exq="30"]')
    phone.page.check('[data-exinc="refl"]')
    phone.page.uncheck('[data-exinc="checkins"]')
    text = phone.page.evaluate("exportText(view)")
    assert "written by AI" in text
    assert "PHQ-9" not in text
    assert "An old entry" not in text  # 40 days ago is outside the last month


def test_custom_date_range(phone):
    phone.open()
    seed(phone)
    open_export(phone)
    old_day = phone.page.evaluate("isoDay(Date.now() - 40 * DAY)")
    phone.page.fill("#exFrom", old_day)
    phone.page.dispatch_event("#exFrom", "change")
    assert "My journal entries (3)" in screen_text(phone)


def test_pdf_page_has_only_the_export(phone):
    phone.open()
    seed(phone)
    open_export(phone)
    phone.page.evaluate("window.print = () => { window.__printed = true }")
    phone.tap('[data-act="exPdf"]')
    assert phone.page.evaluate("window.__printed") is True
    area = phone.page.inner_html("#printArea")
    assert "Felt lonely after the call." in area and "My journal" in area
    assert phone.stored("lastExport"), "remembers the export for 'since my last export'"


def test_ai_summary_sends_only_the_range(phone):
    sent = []

    def fake_worker(route):
        if route.request.method == "OPTIONS":
            return route.fulfill(status=204, headers={"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"})
        body = json.loads(route.request.post_data)
        sent.append(body)
        reply = {"overview": "Two hard days, then better sleep.", "themes": ["loneliness"], "moodTrend": "Lifting.", "toDiscuss": "The call."}
        route.fulfill(
            status=200,
            content_type="application/json",
            headers={"Access-Control-Allow-Origin": "*"},
            body=json.dumps({"text": "```json\n" + json.dumps(reply) + "\n```", "prompt": "summary-v1"}),
        )

    worker = "https://mock-worker.test/"
    patch_config(phone.context, reflect_url=worker)
    phone.context.route(worker + "**", fake_worker)
    phone.context.route(worker, fake_worker)

    phone.open()
    seed(phone)
    open_export(phone)
    phone.tap('[data-act="exSummary"]')
    phone.page.wait_for_selector("text=Two hard days, then better sleep.")

    assert len(sent) == 1 and sent[0]["mode"] == "summary"
    assert "Felt lonely" in sent[0]["entries"] and "old entry" not in sent[0]["entries"]
    text = phone.page.evaluate("exportText(view)")
    assert "Two hard days" in text and "loneliness" in text
