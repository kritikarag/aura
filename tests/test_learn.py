"""Learn: reading picked for you from tags (Worker mocked), and the My Story export button."""

import json

from conftest import patch_config

WORKER = "https://mock-worker.test/"
REPLY = {
    "books": [
        {
            "title": "Self-Compassion: The Proven Power of Being Kind to Yourself",
            "author": "Kristin Neff",
            "why": "For the harsh voice you mentioned.",
            "summary": "Dr. Kristin Neff shows how to stop beating yourself up. A second sentence here.",
            "cover": "https://books.google.com/cover.jpg",
            "year": "2011",
            "links": {
                "amazon": "https://www.amazon.in/s?k=Self-Compassion&i=stripbooks",
                "goodreads": "https://www.goodreads.com/search?q=Self-Compassion",
                "google": "https://books.google.co.in/books?id=abc",
            },
        }
    ],
    "articles": [{"title": "Loneliness", "url": "https://www.mind.org.uk/loneliness/", "site": "mind.org.uk", "why": "Ways to feel less alone."}],
    "checked": {"books": 8, "articles": 6},
}


def mock_worker(phone, reply, sent):
    def handle(route):
        if route.request.method == "OPTIONS":
            return route.fulfill(status=204, headers={"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"})
        sent.append(json.loads(route.request.post_data))
        route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(reply))

    patch_config(phone.context, reflect_url=WORKER)
    phone.context.route(WORKER, handle)
    phone.context.route("https://books.google.com/**", lambda r: r.fulfill(status=200, content_type="image/png", body=b""))


def test_tags_to_checked_books_and_articles(phone):
    sent = []
    mock_worker(phone, REPLY, sent)
    phone.open()
    phone.tab("learn")
    phone.page.click("[data-rectopic='Loneliness']")
    phone.page.fill("#recTag", "harsh inner voice")
    phone.page.press("#recTag", "Enter")
    assert phone.stored("learnTags") == ["Loneliness", "harsh inner voice"]
    phone.tap('[data-act="recGo"]')
    phone.page.wait_for_selector(".book")

    assert sent == [{"mode": "recommend", "tags": ["Loneliness", "harsh inner voice"]}], "only the tags are sent"
    card = phone.page.inner_text(".book")
    assert "Self-Compassion" in card and "Kristin Neff" in card and "stop beating yourself up." in card
    assert "A second sentence" not in card, "the card shows a one-line summary"
    assert "12 suggestions didn't pass" in phone.page.inner_text("main")
    assert phone.page.get_attribute(".artlink", "href") == "https://www.mind.org.uk/loneliness/"

    phone.page.click(".book")
    sheet = phone.page.inner_text("#sheet")
    assert "Why it might help" in sheet and "A second sentence here." in sheet
    links = phone.page.eval_on_selector_all("#sheet a.btnlink", "els => els.map(e => [e.textContent, e.href, e.target])")
    assert [l[0] for l in links] == ["Amazon.in ↗", "Goodreads ↗", "Google Books ↗"]
    assert all(l[2] == "_blank" for l in links), "store links open in a new tab"


def test_removing_a_tag_and_crisis_tags(phone):
    sent = []
    mock_worker(phone, {"crisis": True}, sent)
    phone.open()
    phone.tab("learn")
    phone.page.fill("#recTag", "want to give up on everything")
    phone.tap('[data-act="recAdd"]')
    phone.tap('[data-act="recGo"]')
    phone.page.wait_for_selector("#sheet.open")
    assert "talk to someone" in phone.page.inner_text("#sheet"), "help instead of a reading list"
    phone.page.keyboard.press("Escape")
    phone.page.evaluate("closeSheet()")
    phone.page.click("[data-recdel='0']")
    assert phone.stored("learnTags") == []


def test_no_worker_means_no_ai_button_but_picked_books_stay(phone):
    phone.open()
    phone.tab("learn")
    assert not phone.page.is_visible('[data-act="recGo"]')
    assert "Books we picked" in phone.page.inner_text("main")


def test_export_from_my_story_has_the_story_ticked(phone):
    phone.open()
    phone.write_entry("A hard week at home.")
    phone.tab("story")
    phone.page.fill("#sShort", "Grew up far from family.")
    phone.tap('[data-act="saveStory"]')
    phone.tap('[data-act="export"][data-story="1"]')
    assert phone.page.is_checked('[data-exinc="story"]')
    text = phone.page.evaluate("exportText(view)")
    assert "Grew up far from family." in text and "A hard week at home." in text
