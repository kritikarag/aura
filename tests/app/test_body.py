"""Body check-in: everyday options, "Something else" in your own words, old logs kept, the doctor rule."""

import json
from datetime import datetime, timedelta


def day(n_ago):
    """The same day key the app uses (JavaScript's toDateString), n days ago."""
    return (datetime.now() - timedelta(days=n_ago)).strftime("%a %b %d %Y")


def test_only_everyday_options(phone):
    phone.open()
    labels = phone.page.locator("[data-sym]").all_inner_texts()
    assert labels == ["Sleeping badly", "Low appetite", "Low energy", "Headaches", "Stomach upset"]
    text = phone.page.inner_text("main")
    assert "weight" not in text.lower() and "hair" not in text.lower()


def test_tapping_saves_by_name(phone):
    phone.open()
    phone.tap('[data-sym="energy"]')
    assert phone.stored("body2") == {day(0): ["energy"]}
    assert phone.page.locator('[data-sym="energy"]').get_attribute("aria-pressed") == "true"


def test_something_else_in_your_own_words(phone):
    phone.open()
    phone.tap('[data-act="bodyOther"]')
    phone.page.fill("#bodyOtherTxt", "Jaw feels tight when I wake up")
    phone.tap('[data-act="bodyOtherSave"]')
    assert phone.stored("bodyNotes") == {day(0): "Jaw feels tight when I wake up"}
    assert "Also noted today: Jaw feels tight when I wake up" in phone.page.inner_text("main")
    # It can be removed again
    phone.tap('[data-act="bodyOther"]')
    phone.tap('[data-act="bodyOtherDel"]')
    assert phone.stored("bodyNotes") == {}


def test_crisis_words_in_a_note_bring_gentle_help(phone):
    phone.open()
    phone.tap('[data-act="bodyOther"]')
    phone.page.fill("#bodyOtherTxt", "I want to die")
    phone.tap('[data-act="bodyOtherSave"]')
    assert phone.page.locator("#sheet").is_visible()
    assert phone.page.locator('#sheet [data-act="talk"]').is_visible()


def test_old_logs_are_kept_and_removed_options_dropped(phone):
    # The old format saved numbers: 0 sleep, 3 hair fall, 5 stomach, 6 weight loss
    old = {day(1): [0, 3, 6], day(2): [6], day(3): [5]}
    phone.context.add_init_script(f"localStorage.setItem('aura.body', {json.dumps(json.dumps(old))});")
    phone.open()
    assert phone.stored("body2") == {day(1): ["sleep"], day(3): ["stomach"]}
    assert phone.stored("body") is None, "the old copy, with the dropped options, is removed"


def test_doctor_card_after_seven_days_and_notes_in_the_summary(phone):
    log = {day(i): ["head"] for i in range(7)}
    phone.context.add_init_script(
        f"localStorage.setItem('aura.body2', {json.dumps(json.dumps(log))});"
        f"localStorage.setItem('aura.bodyNotes', {json.dumps(json.dumps({day(2): 'Blurry vision in the evening'}))});"
    )
    phone.open()
    assert "Worth showing a doctor" in phone.page.inner_text("main")
    phone.tap('[data-act="docSum"]')
    summary = phone.page.input_value("#sumTxt")
    assert "Headaches: 7/14 days" in summary
    assert "Other things I noted:" in summary and "Blurry vision in the evening" in summary


def test_six_days_is_not_enough_for_the_doctor_card(phone):
    log = {day(i): ["head"] for i in range(6)}
    phone.context.add_init_script(f"localStorage.setItem('aura.body2', {json.dumps(json.dumps(log))});")
    phone.open()
    assert "Worth showing a doctor" not in phone.page.inner_text("main")
