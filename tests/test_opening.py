"""The calm opening on first visit: breath, three screens, then straight into the app."""


def test_opening_leads_into_the_app_and_shows_once(phone):
    page = phone.page
    page.goto(phone.url)
    assert page.is_visible("#welcome"), "first visit should show the opening"
    assert page.is_visible("text=112"), "crisis numbers should be visible from the first screen"

    page.click("#opBreathe")  # one guided breath, then it moves on by itself
    page.wait_for_selector('text=Write what feels heavy.', state="visible", timeout=16000)

    page.click('[data-op-go="2"]')
    page.click('[data-op-go="3"]')
    page.click("#welcomeOk")
    page.wait_for_selector("#welcome", state="hidden", timeout=3000)
    assert page.is_visible('[data-tab="today"]'), "the app should be open after the opening"
    assert phone.stored("welcomed") is True

    page.reload()
    page.wait_for_timeout(300)
    assert not page.is_visible("#welcome"), "the opening should not show again"
