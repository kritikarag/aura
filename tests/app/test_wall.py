"""The anonymous Wall, on a stand-in community backend (tests/fakes/fake_community.js)."""

import pathlib

import pytest

from conftest import Phone, patch_config

FAKES = pathlib.Path(__file__).resolve().parent.parent / "fakes"
SEED = '[{"body": "Couldn\'t sleep again. Anyone else up?", "want": 1}]'


@pytest.fixture
def wall_phone(browser, app_url):
    def make(mod=False, report_weight=1):
        p = Phone(
            browser,
            app_url,
            init_scripts=[
                f"window.__FAKE_SEED = {SEED}; window.__FAKE_MOD = {str(mod).lower()}; window.__FAKE_REPORT_WEIGHT = {report_weight};",
                (FAKES / "fake_community.js").read_text(),
            ],
        )
        patch_config(p.context, community=True)
        made.append(p)
        p.open()
        p.tab("wall")
        p.page.wait_for_selector("text=Couldn't sleep again")
        return p

    made = []
    yield make
    for p in made:
        assert p.errors == [], f"JavaScript errors: {p.errors}"
        p.close()


def settle(p):
    """Wait until the Wall has finished checking, saving and reloading."""
    p.page.wait_for_timeout(50)
    p.page.wait_for_function("!wall.busy && !wall.loading")
    p.page.wait_for_timeout(100)


def post(p, text):
    p.page.fill("#cmTxt", text)
    p.tap('[data-act="cmPost"]')
    settle(p)


def test_post_appears_with_a_nickname(wall_phone):
    p = wall_phone()
    post(p, "First week in a new city and it's lonely.")
    main = p.page.inner_text("main")
    assert "First week in a new city" in main
    assert "You ·" in main, "your own post is marked as yours"
    assert "Gentle River" in main, "others show only a nickname"


def test_contact_details_are_refused_and_the_text_is_kept(wall_phone):
    p = wall_phone()
    post(p, "dm me on insta, I'm lonely")
    assert "leave out phone numbers" in p.toast()
    assert p.page.input_value("#cmTxt") == "dm me on insta, I'm lonely", "what you typed isn't lost"


def test_crisis_post_stays_private_and_help_is_shown(wall_phone):
    p = wall_phone()
    post(p, "I want to die, nothing helps")
    assert p.page.is_visible("#sheet.open"), "help opens straight away"
    assert "talk to someone" in p.page.inner_text("#sheet")
    p.page.click("[data-act='closeSheet']") if p.page.is_visible("[data-act='closeSheet']") else None
    assert "Only you can see this" in p.page.inner_text("main")


def test_status_and_reactions(wall_phone):
    p = wall_phone()
    p.page.fill("#stTxt", "heavy day, but I ate")
    p.tap('[data-act="cmStatus"]')
    settle(p)
    assert "Your status: heavy day, but I ate" in " ".join(p.page.inner_text("main").split())
    p.page.click("[data-react$=':strength']")
    settle(p)
    btn = "[data-react$=':strength']"
    assert "".join(p.page.locator(btn).first.inner_text().split()) == "💪1", "count shows beside the emoji"
    assert p.page.locator(btn).first.get_attribute("aria-label") == "Sending strength", "screen readers hear words"
    p.page.click(btn)
    settle(p)
    assert "".join(p.page.locator(btn).first.inner_text().split()) == "💪", "tapping again takes it back"


def test_replies_kind_and_unkind(wall_phone):
    p = wall_phone()
    p.page.click("[data-replies]")
    box = p.page.locator("textarea[id^='rep-']")
    box.fill("just get over it")
    p.page.click("[data-cmreply]")
    settle(p)
    assert "might hurt them" in p.toast()
    p.page.locator("textarea[id^='rep-']").fill("Me too. Try a warm shower and no phone for an hour.")
    p.page.click("[data-cmreply]")
    settle(p)
    assert "warm shower" in p.page.inner_text("main")


def test_three_reports_hide_a_post_and_moderator_restores_it(wall_phone):
    p = wall_phone(mod=True, report_weight=3)  # one report counts as three, to test the threshold
    p.page.click("[data-cmreport^='post:']")
    p.page.click("[data-cmreason$=':rpUnkind']")
    settle(p)
    main = p.page.inner_text("main")
    assert "Review queue · 1" in main
    p.page.click("[data-mod$=':visible']")
    settle(p)
    assert "nothing to review" in p.page.inner_text("main")


def test_share_a_journal_entry_to_the_wall(wall_phone):
    p = wall_phone()
    p.write_entry("Today I finally asked for help at work.")
    p.tab("journal")
    p.page.click("[data-open]")
    p.page.click("[data-share='wall']")
    p.tap('[data-act="share"]')
    settle(p)
    assert p.stored("entries")[0]["share"] == "wall"
    p.tab("wall")
    assert "finally asked for help" in p.page.inner_text("main")


def test_wall_is_hidden_when_community_is_off(phone):
    phone.open()
    assert not phone.page.is_visible('[data-tab="wall"]')


def test_names_are_flagged_before_posting(wall_phone):
    p = wall_phone()
    p.page.fill("#cmTxt", "I told Riya everything and she laughed.")
    p.tap('[data-act="cmPost"]')
    assert "mentions: Riya" in p.page.inner_text("#cmNames")
    assert p.page.evaluate("window.__AURA_COMMUNITY.calls.length") == 0, "not posted yet"
    p.tap('[data-act="cmPost"]')  # tap again to post it as it is
    settle(p)
    assert "I told Riya everything" in p.page.inner_text("main")
