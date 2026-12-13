"""Mood check-in: PHQ-9 and GAD-7 scoring, bands, the self-harm path and the Hindi wording."""

import json

import pytest

from conftest import patch_config


def answer_all(phone, phq, gad):
    """Tap the answers: phq is 9 numbers and gad is 7 numbers, each 0-3."""
    for i, n in enumerate(phq):
        phone.tap(f'[data-sc="phq9:{i}:{n}"]')
    for i, n in enumerate(gad):
        phone.tap(f'[data-sc="gad7:{i}:{n}"]')


def start_checkin(phone):
    phone.tab("support")
    phone.tap('[data-act="scrStart"]')


@pytest.mark.parametrize(
    "phq, gad, phq_band, gad_band",
    [
        ([0] * 9, [0] * 7, "Minimal", "Minimal"),
        ([1, 1, 1, 1, 1, 0, 0, 0, 0], [1, 1, 1, 1, 1, 0, 0], "Mild", "Mild"),  # 5 and 5
        ([2, 2, 2, 2, 2, 0, 0, 0, 0], [2, 2, 2, 2, 2, 0, 0], "Moderate", "Moderate"),  # 10 and 10
        ([2, 2, 2, 2, 2, 2, 2, 1, 0], [3, 3, 3, 3, 3, 0, 0], "Moderately severe", "Severe"),  # 15 and 15
        ([3] * 9, [3] * 7, "Severe", "Severe"),  # 27 and 21
    ],
)
def test_scores_and_bands(phone, phq, gad, phq_band, gad_band):
    phone.open()
    start_checkin(phone)
    answer_all(phone, phq, gad)
    phone.tap('[data-act="scrDone"]')

    result = phone.stored("screens")[0]
    assert result["phq9"]["score"] == sum(phq)
    assert result["gad7"]["score"] == sum(gad)
    text = phone.page.inner_text("main")
    assert phq_band in text and gad_band in text
    assert "not a diagnosis" in text


def test_every_question_must_be_answered(phone):
    phone.open()
    start_checkin(phone)
    phone.tap('[data-act="scrDone"]')
    assert "answer every question" in phone.toast()


def test_self_harm_answer_shows_help_immediately(phone):
    phone.open()
    start_checkin(phone)
    phone.tap('[data-sc="phq9:8:1"]')  # question 9, "Several days"
    assert phone.page.locator("#sc9").is_visible()
    phone.tap('[data-sc="phq9:8:0"]')  # back to "Not at all"
    assert not phone.page.locator("#sc9").is_visible()


def test_hindi_uses_the_official_wording(phone):
    patch_config(phone.context, hindi=True)  # Hindi is paused in the app; switch it on for this test
    phone.open(lang="hi")
    start_checkin(phone)
    text = phone.page.inner_text("main")
    # A few phrases copied from the official Hindi (India) PHQ-9 and GAD-7
    assert "कुछ करने में बहुत कम दिलचस्पी या मज़ा आना" in text
    assert "आसानी से चिढ़ना या खिजना" in text
    assert "लगभग रोज़ाना" in text


def test_ai_explanation_never_sends_the_journal(phone):
    sent = []

    def fake_worker(route):
        body = json.loads(route.request.post_data)
        sent.append(body)
        reply = {"meaning": f"Explained {body['type']}", "stoodOut": "", "next": ""}
        route.fulfill(
            status=200,
            content_type="application/json",
            headers={"Access-Control-Allow-Origin": "*"},
            body=json.dumps({"text": json.dumps(reply)}),
        )

    worker = "https://mock-worker.test/"
    patch_config(phone.context, reflect_url=worker)
    phone.context.route(worker + "**", fake_worker)
    phone.context.route(worker, fake_worker)

    phone.open()
    phone.write_entry("A private journal entry that must never be sent.")
    start_checkin(phone)
    answer_all(phone, [1] * 9, [1] * 7)
    phone.tap('[data-act="scrDone"]')
    phone.tap('[data-act="scrExplain"]')
    phone.page.wait_for_timeout(500)

    assert len(sent) == 2
    assert all("entry" not in s and "private journal" not in json.dumps(s) for s in sent)
    assert sent[0]["selfHarm"] is True  # question 9 was answered above zero
    assert "Explained phq9" in phone.page.inner_text("main")
