"""Optional sync, tested with two phones sharing one account on a fake Supabase backend.

fake_supabase.js replaces the Supabase client inside the page. Every call it makes goes to
FakeDB (fake_db.py) in this Python process, which plays the server, including row-level security.
"""

import json

from conftest import FAKES
from fake_db import FakeDB

PASSPHRASE = "blue river morning"


def sync_phone(make_phone, db):
    p = make_phone(
        init_scripts=[(FAKES / "fake_supabase.js").read_text()],
        bindings={"__db": db.handle},
    )
    return p.open()


def sign_in(phone, email="k@example.com"):
    phone.tap("#setBtn")
    phone.page.fill("#syncEmail", email)
    phone.tap('[data-act="syncEmail"]')
    phone.page.fill("#syncCode", "123456")  # the fake backend accepts this code
    phone.tap('[data-act="syncCode"]')
    phone.page.wait_for_timeout(600)


def sync_now(phone):
    phone.page.evaluate("__aura.syncNow()")
    phone.page.wait_for_timeout(1500)


def texts(phone):
    return [e["text"] for e in phone.stored("entries", [])]


def test_two_phones_stay_in_sync_and_server_sees_only_ciphertext(make_phone):
    db = FakeDB()

    a = sync_phone(make_phone, db)
    a.write_entry("First entry on phone A, about my sister.")
    sign_in(a)
    a.page.fill("#sp1", PASSPHRASE)
    a.page.fill("#sp2", PASSPHRASE)
    a.tap('[data-act="syncCreate"]')
    a.page.wait_for_timeout(2500)

    server = json.dumps({"items": list(db.items.values()), "vaults": db.vaults})
    assert "sister" not in server, "the server must never see journal text"

    b = sync_phone(make_phone, db)
    b.write_entry("Entry written on phone B.")
    sign_in(b)
    b.page.fill("#sp1", "not the passphrase")
    b.tap('[data-act="syncUnlock"]')
    b.page.wait_for_timeout(2500)
    assert "didn't unlock" in b.toast()

    b.page.fill("#sp1", PASSPHRASE)
    b.tap('[data-act="syncUnlock"]')
    b.page.wait_for_timeout(3500)
    assert sorted(texts(b)) == sorted(
        ["First entry on phone A, about my sister.", "Entry written on phone B."]
    )

    sync_now(a)
    assert "Entry written on phone B." in texts(a)

    # A deletion on one phone removes the entry on the other
    b.page.evaluate(
        "__aura.saveEntries(__aura.entries().filter(e => !e.text.startsWith('First')))"
    )
    sync_now(b)
    sync_now(a)
    assert texts(a) == ["Entry written on phone B."]


def test_delete_account_clears_the_server_but_not_the_phone(make_phone):
    db = FakeDB()
    a = sync_phone(make_phone, db)
    a.write_entry("Keep this on my phone.")
    sign_in(a)
    a.page.fill("#sp1", PASSPHRASE)
    a.page.fill("#sp2", PASSPHRASE)
    a.tap('[data-act="syncCreate"]')
    a.page.wait_for_timeout(2500)
    assert db.items

    a.tap("#setBtn")
    a.tap('[data-act="syncDelete"]')
    a.tap('[data-act="syncDelete"]')  # second tap confirms
    a.page.wait_for_timeout(800)
    assert db.items == {} and db.vaults == {}
    assert texts(a) == ["Keep this on my phone."]
