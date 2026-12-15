"""Local-only mode: community features are hidden, and sharing goes through the phone's share menu."""

SHARE_SPY = "navigator.share = data => { window.__shared = data; return Promise.resolve(); };"


def test_five_tabs_and_no_community(phone):
    phone.open()
    tabs = phone.page.eval_on_selector_all("#tabs button", "els => els.map(e => e.dataset.tab)")
    assert tabs == ["today", "journal", "story", "learn", "support"]
    phone.tab("support")
    assert phone.page.locator("text=Support circles").count() == 0


def test_send_an_entry_to_someone_you_trust(make_phone):
    p = make_phone(init_scripts=[SHARE_SPY]).open()
    p.write_entry("Felt alone again tonight.")
    shares = p.page.eval_on_selector_all("[data-share]", "els => els.map(e => e.dataset.share)")
    assert shares == ["private", "trusted"]
    p.tap('[data-share="trusted"]')
    p.tap('[data-act="sendEntry"]')
    assert p.page.evaluate("window.__shared.text") == "Felt alone again tonight."


def test_send_my_story_never_includes_the_private_layer(make_phone):
    p = make_phone(init_scripts=[SHARE_SPY]).open()
    p.tab("story")
    p.page.fill("#sShort", "Grew up far from home.")
    p.page.fill("#sPriv", "SECRET PRIVATE PART")
    p.tap('[data-act="saveStory"]')
    p.tap('[data-act="sendStory"]')
    shared = p.page.evaluate("window.__shared.text")
    assert "Grew up far from home." in shared
    assert "SECRET" not in shared


def test_hindi_is_paused(phone):
    phone.page.add_init_script("localStorage.setItem('aura.lang', JSON.stringify('hi'))")
    phone.open()
    assert phone.page.locator("#langBtn").is_hidden()
    assert "Today" in phone.page.inner_text("nav")  # still English, even if Hindi was chosen before
