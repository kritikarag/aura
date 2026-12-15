"""Things Aura should keep in mind: saved on the phone, sent only with a reflection the person asked for."""

import json

from conftest import patch_config

WORKER = "https://mock-worker.test/"


def fake_worker(sent):
    def handle(route):
        sent.append(json.loads(route.request.post_data))
        reply = {"hear": "H", "angle": "A", "yourPart": "", "step": "S"}
        route.fulfill(
            status=200,
            content_type="application/json",
            headers={"Access-Control-Allow-Origin": "*"},
            body=json.dumps({"text": json.dumps(reply), "prompt": "reflect-v3"}),
        )

    return handle


def save_note(phone, text):
    phone.tap("#setBtn")
    phone.page.fill("#ctxNote", text)
    phone.tap('[data-act="ctxSave"]')


def reflect_on_first_entry(phone):
    phone.tab("journal")
    phone.tap("[data-open]")
    phone.tap('[data-act="reflect"]')
    phone.page.wait_for_timeout(400)


def test_note_is_saved_and_sent_with_a_reflection(phone):
    sent = []
    patch_config(phone.context, reflect_url=WORKER)
    phone.context.route(WORKER, fake_worker(sent))
    phone.open()
    save_note(phone, "I moved to Bengaluru recently and don't know anyone yet.")
    assert phone.stored("context") == "I moved to Bengaluru recently and don't know anyone yet."
    assert "keep this in mind" in phone.toast()
    phone.tap('[data-act="closeSheet"]')

    phone.write_entry("Quiet weekend again.")
    assert sent == [], "nothing is sent until Reflect is tapped"
    reflect_on_first_entry(phone)
    assert len(sent) == 1
    assert sent[0]["context"] == "I moved to Bengaluru recently and don't know anyone yet."
    assert sent[0]["entry"] == "Quiet weekend again."


def test_no_note_sends_nothing_extra(phone):
    sent = []
    patch_config(phone.context, reflect_url=WORKER)
    phone.context.route(WORKER, fake_worker(sent))
    phone.open()
    phone.write_entry("Quiet weekend again.")
    reflect_on_first_entry(phone)
    assert sent[0]["context"] == ""


def test_clearing_the_note_removes_it(phone):
    phone.open()
    save_note(phone, "Exams this month")
    phone.page.fill("#ctxNote", "")
    phone.tap('[data-act="ctxSave"]')
    assert phone.stored("context") is None


def test_crisis_words_in_the_note_bring_gentle_help(phone):
    phone.open()
    save_note(phone, "I don't want to live anymore")
    assert phone.page.locator('#sheet [data-act="talk"]').is_visible()
