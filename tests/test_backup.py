"""Keeping data safe: backups (with and without a passphrase), restore, and working offline."""

import json


def save_backup(phone, passphrase, path):
    phone.tap("#setBtn")
    phone.tap('[data-act="bkOpen"]')
    phone.page.fill("#bkPass", passphrase)
    with phone.page.expect_download() as download:
        phone.tap('[data-act="bkSave"]')
    download.value.save_as(path)
    return json.loads(path.read_text())


def restore(phone, path, passphrase=""):
    if not phone.page.locator("#bkFile").is_visible():  # the sheet stays open after a wrong passphrase
        phone.tap("#setBtn")
        phone.tap('[data-act="bkOpen"]')
    phone.page.set_input_files("#bkFile", str(path))
    phone.page.fill("#bkPass2", passphrase)
    phone.tap('[data-act="bkRestore"]')
    phone.page.wait_for_timeout(2500)


def test_locked_backup_hides_the_journal_and_restores(make_phone, tmp_path):
    a = make_phone(accept_downloads=True).open()
    a.write_entry("My sister called today.")
    backup = save_backup(a, "blue river 42", tmp_path / "backup.json")

    assert backup["encrypted"] is True
    assert "sister" not in (tmp_path / "backup.json").read_text()

    b = make_phone().open()  # a new phone
    restore(b, tmp_path / "backup.json", "wrong passphrase")
    assert b.stored("entries", []) == []
    restore(b, tmp_path / "backup.json", "blue river 42")
    assert [e["text"] for e in b.stored("entries")] == ["My sister called today."]


def test_unlocked_backup_restores(make_phone, tmp_path):
    a = make_phone(accept_downloads=True).open()
    a.write_entry("Plain backup entry.")
    backup = save_backup(a, "", tmp_path / "plain.json")
    assert backup["encrypted"] is False

    b = make_phone().open()
    restore(b, tmp_path / "plain.json")
    assert [e["text"] for e in b.stored("entries")] == ["Plain backup entry."]


def test_not_an_aura_file_changes_nothing(make_phone, tmp_path):
    other = tmp_path / "other.json"
    other.write_text('{"hello": "world"}')
    p = make_phone().open()
    p.write_entry("Still here.")
    restore(p, other)
    assert "Aura backup" in p.toast()
    assert [e["text"] for e in p.stored("entries")] == ["Still here."]


def test_works_offline_after_first_visit(phone):
    phone.open()
    phone.write_entry("Written while online.")
    phone.page.wait_for_timeout(1000)  # let the offline helper save the app files
    phone.context.set_offline(True)
    phone.page.reload()
    assert phone.page.locator("#tabs button").count() == 5
    assert phone.stored("entries")[0]["text"] == "Written while online."
    phone.context.set_offline(False)
