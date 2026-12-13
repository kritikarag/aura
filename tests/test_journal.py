"""Journal: writing, editing and the safety check on entries."""


def test_write_an_entry(phone):
    phone.open()
    phone.write_entry("Felt tired after work. Skipped dinner.")
    entries = phone.stored("entries")
    assert len(entries) == 1
    assert entries[0]["text"] == "Felt tired after work. Skipped dinner."


def test_edit_an_entry(phone):
    phone.open()
    phone.write_entry("First version.")
    phone.tap('[data-act="edit"]')
    phone.page.fill("#editTxt", "Second version, after talking to a friend.")
    phone.tap('[data-act="editSave"]')

    entry = phone.stored("entries")[0]
    assert entry["text"] == "Second version, after talking to a friend."
    assert entry.get("edited"), "an edited entry should record when it was edited"


def test_cannot_save_an_empty_edit(phone):
    phone.open()
    phone.write_entry("Something.")
    phone.tap('[data-act="edit"]')
    phone.page.fill("#editTxt", "   ")
    phone.tap('[data-act="editSave"]')
    assert "can't be empty" in phone.toast()
    assert phone.stored("entries")[0]["text"] == "Something."


def test_cancel_edit_keeps_text(phone):
    phone.open()
    phone.write_entry("Keep me.")
    phone.tap('[data-act="edit"]')
    phone.page.fill("#editTxt", "Changed my mind")
    phone.tap('[data-act="editCancel"]')
    assert phone.stored("entries")[0]["text"] == "Keep me."


def test_crisis_language_in_an_edit_offers_help(phone):
    phone.open()
    phone.write_entry("An ordinary day.")
    phone.tap('[data-act="edit"]')
    phone.page.fill("#editTxt", "I want to die.")
    phone.tap('[data-act="editSave"]')
    assert phone.page.evaluate("document.getElementById('sheet').classList.contains('open')")
