"""Shared test setup for Aura's end-to-end tests.

Each test opens the real app in a headless Chrome sized like a phone, and taps through it the way
a person would. The app (the app/ folder) is served by a small local web server.
"""

import functools
import http.server
import json
import pathlib
import re
import threading

import pytest
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = ROOT / "app"  # the website
TESTS = pathlib.Path(__file__).resolve().parent
FAKES = TESTS / "fakes"  # stand-ins for Supabase and the community backend
PHONE = {"viewport": {"width": 390, "height": 844}, "is_mobile": True, "has_touch": True}


@pytest.fixture(scope="session")
def app_url():
    """Serve the repository on a free local port for the whole test run."""
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):  # keep test output quiet
            pass

    handler = functools.partial(Quiet, directory=str(APP))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{server.server_port}/index.html"
    server.shutdown()


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


class Phone:
    """One simulated phone: a fresh browser with its own storage, opened on Aura."""

    def __init__(self, browser, url, *, init_scripts=(), bindings=None, accept_downloads=False):
        self.context = browser.new_context(**PHONE, accept_downloads=accept_downloads)
        for name, fn in (bindings or {}).items():
            self.context.expose_function(name, fn)
        for script in init_scripts:
            self.context.add_init_script(script)
        self.page = self.context.new_page()
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.url = url
        # Tests never call the real AI Worker: reflection is off unless a test points it at a mock.
        patch_config(self.context, reflect_url="")

    def open(self, *, lang=None):
        self.page.goto(self.url)
        for step in ("1", "2", "3"):  # skip the breath, then through the opening screens
            self.page.click(f'[data-op-go="{step}"]')
        self.page.click("#welcomeOk")
        self.page.wait_for_timeout(900)  # the opening fades out
        if lang == "hi":
            self.page.click("#langBtn")
        return self

    # Small helpers so tests read like instructions
    def tap(self, selector):
        self.page.click(selector)

    def tab(self, name):
        self.page.click(f'[data-tab="{name}"]')

    def toast(self):
        return self.page.locator("#toast").inner_text()

    def stored(self, key, default=None):
        """Read a value Aura saved, e.g. phone.stored("entries")."""
        raw = self.page.evaluate("k => localStorage.getItem('aura.' + k)", key)
        return default if raw is None else json.loads(raw)

    def write_entry(self, text):
        self.tab("today")
        self.page.fill("#txt", text)
        self.tap('[data-act="save"]')
        self.page.wait_for_timeout(150)

    def close(self):
        self.context.close()


@pytest.fixture
def phone(browser, app_url):
    """A fresh phone for one test. Fails the test if the page throws any JavaScript error."""
    p = Phone(browser, app_url)
    yield p
    assert p.errors == [], f"JavaScript errors: {p.errors}"
    p.close()


@pytest.fixture
def make_phone(browser, app_url):
    """Make several phones in one test (for sync). Each is checked for errors at the end."""
    phones = []

    def _make(**kwargs):
        p = Phone(browser, app_url, **kwargs)
        phones.append(p)
        return p

    yield _make
    for p in phones:
        assert p.errors == [], f"JavaScript errors: {p.errors}"
        p.close()


def patch_config(context, *, reflect_url=None, hindi=None, community=None):
    """Change settings in app/js/base/config.js for one test only, e.g. point at a mock AI Worker or turn Hindi on.
    Settings add up: calling it twice keeps both changes."""
    cfg = getattr(context, "_aura_cfg", None)
    first = cfg is None
    if first:
        cfg = context._aura_cfg = {}
    if reflect_url is not None:
        cfg["reflect_url"] = reflect_url
    if hindi is not None:
        cfg["hindi"] = hindi
    if community is not None:
        cfg["community"] = community
    if not first:
        return

    def handle(route):
        response = route.fetch()
        body = response.text()
        if "reflect_url" in cfg:
            body = re.sub(r'const REFLECT_URL\s*=\s*"[^"]*";', f'const REFLECT_URL="{cfg["reflect_url"]}";', body)
        if "hindi" in cfg:
            body = re.sub(r"const HINDI\s*=\s*\w+;", f"const HINDI = {str(cfg['hindi']).lower()};", body)
        if "community" in cfg:
            body = re.sub(r"const COMMUNITY\s*=\s*\w+;", f"const COMMUNITY = {str(cfg['community']).lower()};", body)
        route.fulfill(response=response, body=body)

    context.route("**/js/base/config.js", handle)
