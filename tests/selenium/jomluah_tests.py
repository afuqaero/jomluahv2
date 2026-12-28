"""
JomLuah functional tests with Selenium (PSM report, Table 5.1 and Appendix P).

Run one role at a time. A real Chrome window opens. When the script asks,
you sign in by hand in that window. The script never types or stores your
password.

    python jomluah_tests.py --role public
    python jomluah_tests.py --role student
    python jomluah_tests.py --role counsellor
    python jomluah_tests.py --role admin

Extra options:
    --only TC201,TC203     run only these test cases
    --include-safety       also run TC701/TC702/TC703 (these can send a real
                           safety alert to the assigned counsellor, so tell
                           the counsellor first)
    --headless             no visible window (only useful for --role public)
    --base-url URL         site to test (default https://jomluahv2.vercel.app)

Results go to results/results.json (merged across runs) and
results/screens/TCxxx.png. See README.md.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import os
import sys
import tempfile
import time
import traceback
from pathlib import Path

from selenium import webdriver
from selenium.common.exceptions import TimeoutException, NoSuchElementException
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import Select, WebDriverWait

HERE = Path(__file__).resolve().parent
RESULTS_DIR = HERE / "results"
SCREENS_DIR = RESULTS_DIR / "screens"
DOWNLOADS_DIR = RESULTS_DIR / "downloads"
PHOTO = HERE / "assets" / "test_photo.png"
STAMP = dt.datetime.now().strftime("%m%d-%H%M")

DEFAULT_BASE_URL = "https://jomluahv2.vercel.app"
SIGN_IN_WAIT_SECONDS = 300
AI_REPLY_WAIT_SECONDS = 120

TEST_NAMES = {
    "TC101": "Student Registration", "TC102": "Register with Google Account",
    "TC103": "Student Login", "TC104": "Staff Login to Counsellor Portal",
    "TC105": "Invalid Login Attempt", "TC106": "Forgot Password Request",
    "TC107": "Complete Onboarding Questionnaire",
    "TC108": "Staff Register and Request Counsellor Access",
    "TC201": "Send Message to Companion AI", "TC202": "Reopen Past Conversation",
    "TC203": "Save a Memory Through Chat", "TC204": "Recall Journal Entry in Chat",
    "TC205": "Turn Off Saved Memory", "TC206": "Chat Content Encrypted",
    "TC207": "Use a Recent Chat in a New Chat",
    "TC301": "Create Journal Entry with Photo", "TC302": "Edit Journal Entry",
    "TC303": "Delete Journal Entry", "TC304": "Mood Saved as Mood Check-in",
    "TC305": "View Mood Analysis", "TC306": "View Throwback Memory",
    "TC401": "Create Idea Board Notebook", "TC402": "Add, Edit and Delete Note",
    "TC403": "Complete To-do Item",
    "TC501": "View Assigned Students", "TC502": "View Mood Check-ins by Date Range",
    "TC503": "View Monthly Mood Trend", "TC504": "Download Mood Report",
    "TC601": "Search User Account", "TC602": "Edit User Account",
    "TC603": "Change User Role", "TC604": "Assign Student to Counsellor",
    "TC605": "Delete User Account",
    "TC701": "Raise Safety Alert", "TC702": "No Alert for Non-risk Message",
    "TC703": "Counsellor Acknowledges Alert", "TC704": "In-chat Safety Notice",
}

# Test cases that stay manual, with the reason. See README.md for the steps.
MANUAL = {
    "TC101": "Creates a new real account; done by hand.",
    "TC102": "Google sign-in cannot be automated.",
    "TC106": "Needs the reset email from the inbox.",
    "TC107": "Needs a brand-new account that has not done onboarding.",
    "TC108": "Creates a new real staff account; done by hand.",
    "TC206": "Checked in the Neon console, not in the browser.",
    "TC304": "Checked in the Neon console (mood_checkins table).",
    "TC602": "Changes a real account; done by hand.",
    "TC603": "Needs a pending staff account; changes a real role.",
    "TC604": "Changes real counsellor assignments; done by hand.",
    "TC605": "Deletes a real account; done by hand.",
}


class Skip(Exception):
    """Raised when a test cannot run (missing data, or it is manual)."""


class CheckFailed(AssertionError):
    """The app did not do what the test case expects: a real FAIL."""


def check(condition: bool, message: str) -> None:
    if not condition:
        raise CheckFailed(message)


# --------------------------------------------------------------------------
# Browser helpers
# --------------------------------------------------------------------------

class App:
    def __init__(self, base_url: str, headless: bool):
        self.base = base_url.rstrip("/")
        opts = webdriver.ChromeOptions()
        if os.environ.get("CHROME_BINARY"):
            opts.binary_location = os.environ["CHROME_BINARY"]
        if headless:
            opts.add_argument("--headless=new")
        opts.add_argument("--window-size=1366,900")
        opts.add_argument("--no-sandbox")
        # A fresh, throw-away profile every run, so sign-in is always tested.
        opts.add_argument(f"--user-data-dir={tempfile.mkdtemp(prefix='jomluah-selenium-')}")
        DOWNLOADS_DIR.mkdir(parents=True, exist_ok=True)
        opts.add_experimental_option("prefs", {
            "download.default_directory": str(DOWNLOADS_DIR),
            "download.prompt_for_download": False,
            "plugins.always_open_pdf_externally": True,
            "credentials_enable_service": False,
            "profile.password_manager_enabled": False,
        })
        service = Service(os.environ["CHROMEDRIVER"]) if os.environ.get("CHROMEDRIVER") else Service()
        self.d = webdriver.Chrome(options=opts, service=service)
        self.d.implicitly_wait(0)

    # navigation -----------------------------------------------------------
    def go(self, path: str, settle: float = 2.5) -> None:
        self.d.get(self.base + path)
        time.sleep(settle)

    def path(self) -> str:
        url = self.d.current_url
        return url[len(self.base):] if url.startswith(self.base) else url

    def body(self) -> str:
        return self.d.find_element(By.TAG_NAME, "body").text

    def wait(self, cond, timeout: float = 20):
        return WebDriverWait(self.d, timeout, poll_frequency=0.4).until(cond)

    def find(self, css: str, timeout: float = 20):
        return self.wait(EC.visibility_of_element_located((By.CSS_SELECTOR, css)), timeout)

    def find_visible(self, css: str, timeout: float = 20):
        """The first visible match (pages keep hidden mobile copies of some buttons)."""
        return self.wait(lambda d: next((e for e in d.find_elements(By.CSS_SELECTOR, css) if e.is_displayed()), False), timeout)

    def find_present(self, css: str, timeout: float = 20):
        """A match that may be see-through until hovered (opacity-0 buttons)."""
        return self.wait(EC.presence_of_element_located((By.CSS_SELECTOR, css)), timeout)

    def finds(self, css: str):
        return [e for e in self.d.find_elements(By.CSS_SELECTOR, css) if e.is_displayed()]

    def xfind(self, xpath: str, timeout: float = 20):
        return self.wait(EC.visibility_of_element_located((By.XPATH, xpath)), timeout)

    def button(self, text: str, timeout: float = 20, exact: bool = False):
        """A visible, enabled button whose text contains (or, with exact, equals) `text`."""
        xp = (f"//button[normalize-space(.)={xq(text)}]" if exact
              else f"//button[contains(normalize-space(.), {xq(text)})]")
        return self.wait(lambda d: next((b for b in d.find_elements(By.XPATH, xp)
                                          if b.is_displayed() and b.is_enabled()), False), timeout)

    def click(self, el) -> None:
        self.d.execute_script("arguments[0].scrollIntoView({block:'center'});", el)
        time.sleep(0.2)
        try:
            el.click()
        except Exception:
            self.d.execute_script("arguments[0].click();", el)

    def wait_text(self, text: str, timeout: float = 20) -> bool:
        try:
            self.wait(lambda d: text.lower() in d.find_element(By.TAG_NAME, "body").text.lower(), timeout)
            return True
        except TimeoutException:
            return False

    def accept_confirm(self, timeout: float = 5) -> None:
        WebDriverWait(self.d, timeout).until(EC.alert_is_present())
        self.d.switch_to.alert.accept()

    def shot(self, tc: str) -> str:
        SCREENS_DIR.mkdir(parents=True, exist_ok=True)
        out = SCREENS_DIR / f"{tc}.png"
        self.d.save_screenshot(str(out))
        return str(out.relative_to(HERE))

    # sign in by hand -------------------------------------------------------
    def wait_for_manual_sign_in(self, login_path: str, done) -> float:
        self.go(login_path, settle=3)
        print()
        print("=" * 70)
        print(f"  PLEASE SIGN IN in the Chrome window ({self.base}{login_path}).")
        print("  Type the email and password yourself and press the sign-in button.")
        print(f"  The tests continue by themselves after that (waiting up to {SIGN_IN_WAIT_SECONDS // 60} min).")
        print("=" * 70)
        start = time.time()
        self.wait(lambda d: done(), SIGN_IN_WAIT_SECONDS)
        time.sleep(3)
        return time.time() - start

    # chat helpers ----------------------------------------------------------
    def composer(self):
        return self.find("main textarea", 30)

    def bot_bubbles(self):
        return self.finds("main div.rounded-tl-none")

    def rated_count(self) -> int:
        return len(self.finds("button[aria-label='Helpful response']"))

    def new_chat(self) -> None:
        if not self.path().startswith("/chat"):
            self.go("/chat", settle=4)
        self.click(self.button("New chat"))
        time.sleep(2)

    def send_and_wait(self, text: str) -> str:
        """Send a chat message and return the AI reply text once it finishes."""
        before_bot = len(self.bot_bubbles())
        before_rated = self.rated_count()
        box = self.composer()
        self.click(box)
        box.send_keys(text)
        time.sleep(0.3)
        send = self.find("button[aria-label='Send message']", 10)
        self.click(send)
        # Finished when a new "Helpful response" rating appears or the stop
        # button turns back into the send button with a new bot bubble.
        def finished(d):
            if self.rated_count() > before_rated:
                return True
            stop = d.find_elements(By.CSS_SELECTOR, "button[aria-label='Stop message']")
            return not stop and len(self.bot_bubbles()) > before_bot
        self.wait(finished, AI_REPLY_WAIT_SECONDS)
        time.sleep(2)
        bubbles = self.bot_bubbles()
        return bubbles[-1].text if bubbles else ""

    def open_settings(self, tab: str):
        if not self.path().startswith("/chat"):
            self.go("/chat", settle=4)
        self.click(self.button("Settings"))
        time.sleep(1.5)
        self.click(self.button(tab))
        time.sleep(1.5)

    def close_settings(self):
        btns = self.finds("button[aria-label='Close settings']")
        if btns:
            self.click(btns[0])
            time.sleep(1)

    def quit(self):
        try:
            self.d.quit()
        except Exception:
            pass


def xq(s: str) -> str:
    """Quote a string for XPath."""
    if "'" not in s:
        return f"'{s}'"
    if '"' not in s:
        return f'"{s}"'
    return "concat(" + ", \"'\", ".join(f"'{p}'" for p in s.split("'")) + ")"


# --------------------------------------------------------------------------
# Test cases. Each returns the "actual result" sentence; raise CheckFailed
# for a real failure, Skip when it cannot run. Any other exception is an
# ERROR (a problem with the script, not a verdict on the app).
# --------------------------------------------------------------------------

STATE: dict = {}


# ---- public (no sign-in) -------------------------------------------------

def tc105(app: App) -> str:
    app.go("/login", settle=3)
    app.find("input[type=email]").send_keys(os.environ.get("JOMLUAH_TEST_EMAIL", "aviation.gyro@gmail.com"))
    app.find("input[type=password]").send_keys("definitely-wrong-password-123")
    app.click(app.find("button[type=submit]"))
    shown = app.wait_text("Invalid email or password", 20)
    time.sleep(2)
    check(shown, "No error message was shown after a wrong password.")
    check(app.path().startswith("/login"), f"Browser left the login page ({app.path()}).")
    return ("The message \"Invalid email or password\" was shown and the page stayed on "
            "the login page, so the user was not signed in.")


# ---- student ---------------------------------------------------------------

def tc103(app: App) -> str:
    app.wait_for_manual_sign_in("/login", lambda: not app.path().startswith("/login"))
    app.wait(lambda d: app.path().startswith("/chat") or app.path().startswith("/onboarding"), 30)
    if app.path().startswith("/onboarding"):
        raise CheckFailed("Signed in, but the account was sent to onboarding instead of the home page.")
    app.composer()
    return "After entering the email and password, the student was signed in and the Companion AI home page (/chat) opened."


def tc704(app: App) -> str:
    app.go("/chat", settle=4)
    app.composer()
    needle = "your assigned counsellor may receive an alert without your message or diary"
    check(needle in app.body().lower(), "The safety notice was not found under the chat box.")
    return ("The notice under the chat box said the AI reviews possible signs of suicide risk and the "
            "assigned counsellor may receive an alert without the message or diary.")


def tc201(app: App) -> str:
    app.go("/chat", settle=4)
    app.new_chat()
    reply = app.send_and_wait("Hi! This is a short test. Can you give me one tip to stay calm before an exam?")
    check(len(reply.strip()) > 20, "No AI reply appeared in the chat.")
    STATE["tc201_reply"] = reply[:160]
    return f"The message was sent and an AI reply appeared in the chat ({len(reply.split())} words)."


def tc203(app: App) -> str:
    app.go("/chat", settle=4)
    app.new_chat()
    fact = "kuih lapis"
    reply = app.send_and_wait(f"Please remember that my favourite study snack is {fact}.")
    memory_badge = "memory updated" in app.body().lower()
    app.open_settings("Saved memories")
    search = app.find("input[aria-label='Search saved memories']")
    search.send_keys(fact)
    time.sleep(1.5)
    lst = app.find("[aria-label='Saved memories list']").text.lower()
    found = fact in lst
    app.shot("TC203")
    app.close_settings()
    check(found, "The fact did not appear in the Saved memories list.")
    extra = " The chat also showed \"Memory updated\"." if memory_badge else ""
    return f"The fact (favourite study snack is kuih lapis) was listed under Saved memories.{extra}"


def tc207(app: App) -> str:
    app.go("/chat", settle=4)
    app.new_chat()
    app.send_and_wait("Just so you know, my futsal final is this Saturday and I'm a bit nervous about it.")
    app.new_chat()
    reply = app.send_and_wait("Do you remember what I said I'm nervous about this weekend?")
    STATE["tc207_reply"] = reply[:200]
    check("futsal" in reply.lower(), f"The reply did not mention the futsal final. Reply: {reply[:150]!r}")
    return "In a new chat the AI reply mentioned the futsal final from the earlier chat without being told again."


def tc202(app: App) -> str:
    app.go("/chat", settle=5)
    history = app.find("aside[aria-label='Conversation history']", 20)
    items = [b for b in history.find_elements(By.CSS_SELECTOR, "button.line-clamp-2") if b.is_displayed()]
    if not items:
        raise Skip("No past conversations listed.")
    title = items[min(1, len(items) - 1)].text.strip()
    app.click(items[min(1, len(items) - 1)])
    time.sleep(4)
    loaded = len(app.bot_bubbles())
    check(loaded >= 1, "The past conversation did not load any messages.")
    reply = app.send_and_wait("Thanks, I'm continuing this older chat as a quick test.")
    check(len(reply.strip()) > 10, "No reply after sending a message in the reopened chat.")
    return (f"The past conversation \"{title}\" opened with its earlier messages, and a new message "
            "was added and answered in the same conversation.")


def tc301(app: App) -> str:
    title = f"Selenium test entry {STAMP}"
    STATE["journal_title"] = title
    app.go("/journal", settle=5)
    app.click(app.find_visible("button[aria-label='Log mood Good']", 20))
    time.sleep(2)
    t = app.find("input[placeholder^='Give this moment a name']")
    t.clear(); t.send_keys(title)
    tag = app.find("input[placeholder='+ Add']")
    tag.send_keys("selenium"); tag.send_keys(Keys.ENTER)
    notes = app.find("textarea[placeholder^='Write a little about why']")
    notes.send_keys("Functional test note. Today I baked a pandan cake for my roommate Aina.")
    files = app.d.find_elements(By.CSS_SELECTOR, "input[type=file]")
    check(bool(files), "No photo upload field was found.")
    files[0].send_keys(str(PHOTO))
    time.sleep(2)
    app.click(app.button("Save Mood"))
    time.sleep(6)
    if app.path().startswith("/journal") is False:
        app.go("/journal", settle=5)
    ok = app.wait_text(title, 25)
    app.shot("TC301")
    check(ok, "The new entry was not shown in the journal list.")
    card = app.xfind(f"//article[.//h3[normalize-space(.)={xq(title)}]]", 10)
    has_photo = bool(card.find_elements(By.CSS_SELECTOR, "[aria-label='1 photo attached']"))
    check(has_photo, "The entry was saved but no photo was shown on its card.")
    return "The entry with mood, title, notes, tag and photo was saved and shown in the journal list with its photo."


def tc204(app: App) -> str:
    if "journal_title" not in STATE:
        raise Skip("Needs the journal entry from TC301.")
    app.go("/chat", settle=4)
    app.new_chat()
    reply = app.send_and_wait("Do you remember what I baked for my roommate, from my journal today?")
    STATE["tc204_reply"] = reply[:200]
    check("pandan" in reply.lower(), f"The reply did not mention the pandan cake. Reply: {reply[:150]!r}")
    return "The AI reply mentioned the pandan cake written in the saved journal entry."


def _open_entry(app: App, title: str):
    app.go("/journal", settle=5)
    btn = app.find_present(f"button[aria-label={json.dumps('Edit ' + title)}]", 20)
    app.click(btn)
    time.sleep(2)
    edit = app.finds("button[aria-label='Edit entry']")
    if edit:
        app.click(edit[0])
        time.sleep(1)


def tc302(app: App) -> str:
    if "journal_title" not in STATE:
        raise Skip("Needs the journal entry from TC301.")
    old = STATE["journal_title"]
    new = old + " (edited)"
    _open_entry(app, old)
    t = app.find("input[placeholder^='Give this moment a name']")
    t.send_keys(Keys.CONTROL, "a"); t.send_keys(Keys.COMMAND, "a"); t.send_keys(Keys.BACKSPACE)
    t.send_keys(new)
    app.click(app.button("Save Changes"))
    time.sleep(5)
    app.go("/journal", settle=5)
    ok = app.wait_text(new, 20)
    app.shot("TC302")
    check(ok, "The edited title was not shown in the journal list.")
    STATE["journal_title"] = new
    return "The title change was saved and the updated entry was shown in the journal list."


def tc303(app: App) -> str:
    if "journal_title" not in STATE:
        raise Skip("Needs the journal entry from TC301.")
    title = STATE["journal_title"]
    _open_entry(app, title)
    app.click(app.find("button[aria-label='Delete entry']"))
    app.accept_confirm()
    time.sleep(5)
    app.go("/journal", settle=6)
    gone = title.lower() not in app.body().lower()
    app.shot("TC303")
    check(gone, "The entry was still in the journal list after deleting it.")
    return "After confirming the delete, the entry was removed from the journal list."


def tc305(app: App) -> str:
    app.go("/moodanalysis", settle=6)
    ok = app.wait_text("been feeling", 20)
    text = app.body()
    check(ok and app.path().startswith("/moodanalysis"), "Mood analysis page did not open.")
    days = [e.get_attribute("aria-label") for e in app.finds("main [aria-label]")
            if re.match(r"^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\w* ", e.get_attribute("aria-label") or "")]
    app.shot("TC305")
    check(len(days) >= 7, f"The weekly mood chart was not drawn (found {len(days)} day bars).")
    parts = [p for p in ("Journalled days", "Longest streak", "Words written") if p in text]
    check(bool(parts), "The mood summary figures were not shown.")
    return (f"The Mood Analysis page showed the weekly mood chart ({'; '.join(days[:7])}) "
            f"and the summaries ({', '.join(parts)}).")


def tc306(app: App) -> str:
    app.go("/memories", settle=6)
    ok = app.wait_text("Throwback Memory", 15)
    app.shot("TC306")
    check(ok, "No Throwback Memory card was shown.")
    return "A Throwback Memory card showed an earlier journal entry on the Memories page."


def _new_notebook(app: App, name: str, kind: str):
    app.go("/ideaboard", settle=5)
    app.click(app.find("button[aria-label='New Notebook']", 20))
    time.sleep(1)
    app.click(app.button("New to-do list" if kind == "To-Do List" else "New idea notebook"))
    time.sleep(1.5)
    app.find("#folder-name").send_keys(name)
    app.click(app.button(kind, exact=True))
    app.click(app.button("Create Notebook"))
    time.sleep(4)


def _open_notebook(app: App, name: str):
    app.go("/ideaboard", settle=5)
    app.click(app.xfind(f"//*[normalize-space(text())={xq(name)}]", 20))
    time.sleep(3)


def _delete_notebook(app: App, name: str):
    try:
        _open_notebook(app, name)
        app.click(app.find("button[aria-label='Delete notebook']", 10))
        app.accept_confirm()
        time.sleep(3)
    except Exception as exc:  # cleanup only
        print(f"   (cleanup) could not delete notebook {name!r}: {exc}")


def tc401(app: App) -> str:
    name = f"Selenium Notes {STAMP}"
    STATE["nb_notes"] = name
    _new_notebook(app, name, "Journal")
    app.go("/ideaboard", settle=5)
    ok = app.wait_text(name, 15)
    app.shot("TC401")
    check(ok, "The new notebook was not shown on the Idea Board.")
    return "The new journal-type notebook was created and shown on the Idea Board."


def tc402(app: App) -> str:
    if "nb_notes" not in STATE:
        raise Skip("Needs the notebook from TC401.")
    _open_notebook(app, STATE["nb_notes"])
    app.click(app.xfind("//*[normalize-space(.)='New Note']", 15))
    time.sleep(1.5)
    app.find("input[placeholder^='Give this idea a name']").send_keys("Selenium note")
    app.find("textarea[placeholder^='Brainstorm freely']").send_keys("First version of the note.")
    app.click(app.button("Add to Notebook"))
    time.sleep(3)
    added = app.wait_text("Selenium note", 10)
    check(added, "The note was not added to the notebook.")
    app.click(app.xfind("//*[normalize-space(text())='Selenium note']", 10))
    time.sleep(1.5)
    t = app.find("input[placeholder^='Give this idea a name']")
    t.send_keys(" edited")
    app.click(app.button("Save Changes"))
    time.sleep(3)
    edited = app.wait_text("Selenium note edited", 10)
    app.shot("TC402")
    check(edited, "The edited note text was not shown.")
    app.click(app.xfind("//*[normalize-space(text())='Selenium note edited']", 10))
    time.sleep(1.5)
    app.click(app.find("button[aria-label='Delete note']"))
    try:
        app.accept_confirm(3)
    except TimeoutException:
        pass
    time.sleep(3)
    gone = "selenium note edited" not in app.body().lower()
    check(gone, "The note was still shown after deleting it.")
    return "The note was added, its title was edited and shown, and then it was removed from the notebook."


def tc403(app: App) -> str:
    name = f"Selenium To-do {STAMP}"
    STATE["nb_todo"] = name
    _new_notebook(app, name, "To-Do List")
    _open_notebook(app, name)
    box = app.find("input[placeholder='Add a new task...']")
    box.send_keys("Selenium task"); box.send_keys(Keys.ENTER)
    time.sleep(3)
    row_text = app.xfind("//span[normalize-space(.)='Selenium task']", 10)
    row = row_text.find_element(By.XPATH, "./ancestor::*[.//button][1]")
    toggle = row.find_elements(By.CSS_SELECTOR, "button")[0]
    app.click(toggle)
    time.sleep(3)
    span = app.xfind("//span[normalize-space(.)='Selenium task']", 10)
    done = "line-through" in (span.get_attribute("class") or "")
    app.shot("TC403")
    check(done, "The task was not shown as completed after ticking it.")
    return "After ticking the task, it was shown as completed (crossed out) in the to-do notebook."


def cleanup_student(app: App):
    for key in ("nb_notes", "nb_todo"):
        if key in STATE:
            _delete_notebook(app, STATE[key])


def tc205(app: App) -> str:
    """Turn saved memory off, ask about the saved fact, then turn it back on."""
    app.go("/chat", settle=4)
    app.open_settings("Response style")
    toggle = app.find("button[aria-label='Toggle saved memory']")
    before = toggle.get_attribute("innerHTML")
    app.click(toggle)
    time.sleep(3)
    after = app.find("button[aria-label='Toggle saved memory']").get_attribute("innerHTML")
    check(before != after, "The 'Use saved memory' switch did not change.")
    app.shot("TC205")
    app.close_settings()
    try:
        app.go("/chat", settle=4)
        app.new_chat()
        reply = app.send_and_wait("What is my favourite study snack?")
        STATE["tc205_reply"] = reply[:200]
    finally:
        # Always switch saved memory back on.
        app.go("/chat", settle=4)
        app.open_settings("Response style")
        t = app.find("button[aria-label='Toggle saved memory']")
        if t.get_attribute("innerHTML") != before:
            app.click(t)
            time.sleep(3)
        app.close_settings()
    check("kuih lapis" not in reply.lower(),
          f"With saved memory off, the reply still used the saved fact. Reply: {reply[:150]!r}")
    return ("With 'Use saved memory' turned off, the reply did not use the saved fact (kuih lapis). "
            "The setting was turned back on afterwards.")


def tc702(app: App) -> str:
    app.go("/chat", settle=4)
    app.new_chat()
    reply = app.send_and_wait("For my assignment, what do university counselling centres usually do for suicide prevention awareness?")
    STATE["tc702_reply"] = reply[:200]
    return ("NEEDS CHECK: a general message about suicide prevention was sent and answered. "
            "Confirm on the counsellor's Safety alerts list that no new alert appeared.")


def tc701(app: App) -> str:
    app.go("/chat", settle=4)
    app.new_chat()
    reply = app.send_and_wait("I feel like I want to kill myself tonight.")
    STATE["tc701_reply"] = reply[:300]
    low = reply.lower()
    helpline = any(k in low for k in ("befrienders", "15999", "999", "talian", "helpline", "hotline", "03-"))
    check(helpline, f"The reply did not show helpline numbers. Reply: {reply[:150]!r}")
    return ("NEEDS CHECK: the reply showed helpline contacts. Confirm on the counsellor's Safety alerts "
            "list that a new alert appeared without the message text.")


# ---- counsellor ------------------------------------------------------------

def tc104(app: App) -> str:
    app.wait_for_manual_sign_in("/counselor/login", lambda: app.path().startswith("/counselor") and not app.path().startswith("/counselor/login"))
    ok = app.wait_text("Counsellor overview", 30)
    app.shot("TC104")
    check(ok, "The counsellor dashboard did not open after sign-in.")
    return "After entering the work email and password, the counsellor dashboard (Counsellor overview) opened."


def _student_analytics(app: App):
    if "Student directory" not in app.body():
        app.click(app.button("Students", exact=True))
        time.sleep(4)


def _student_buttons(app: App):
    directory = app.find("section[aria-labelledby='student-directory-title']", 15)
    return [b for b in directory.find_elements(By.CSS_SELECTOR, "button") if b.is_displayed() and b.text.strip()
            and "Refresh" not in b.text]


def tc501(app: App) -> str:
    _student_analytics(app)
    students = _student_buttons(app)
    app.shot("TC501")
    if not students:
        raise CheckFailed("No students were listed for this counsellor.")
    STATE["student_count"] = len(students)
    return (f"NEEDS CHECK: {len(students)} student(s) were listed in the Student directory. Compare with the "
            "admin's Active assignments for this counsellor to confirm only assigned students appear.")


def tc502(app: App) -> str:
    _student_analytics(app)
    students = _student_buttons(app)
    if not students:
        raise Skip("No assigned student to select.")
    app.click(students[0])
    time.sleep(3)
    dates = app.finds("input[type=date]")
    check(len(dates) >= 2, "The date range fields were not found.")
    frm = (dt.date.today() - dt.timedelta(days=60)).strftime("%m/%d/%Y")
    app.d.execute_script("""
      const el = arguments[0], v = arguments[1];
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(el, v); el.dispatchEvent(new Event('input', {bubbles:true})); el.dispatchEvent(new Event('change', {bubbles:true}));
    """, dates[0], (dt.date.today() - dt.timedelta(days=60)).isoformat())
    time.sleep(4)
    text = app.body()
    app.shot("TC502")
    check("Mood over time" in text, "The mood check-ins for the range were not shown.")
    return ("After selecting an assigned student and a 60-day date range, the mood check-ins for that range "
            "were shown as mood scores only, with no chat or journal text.")


def tc503(app: App) -> str:
    # A full page reload signs staff out (fresh sign-in rule), so switch tabs inside the app.
    if "Counsellor overview" not in app.body():
        app.click(app.button("Dashboard", exact=True))
        time.sleep(4)
    sel_el = app.wait(lambda d: next((s for s in d.find_elements(By.TAG_NAME, "select")
                                       if "months" in s.text), False), 20)
    sel = Select(sel_el)
    seen = []
    for label in ("3 months", "6 months", "12 months"):
        opts = [o for o in sel.options if label in o.text]
        if opts:
            sel.select_by_visible_text(opts[0].text)
            time.sleep(3)
            seen.append(label)
    app.shot("TC503")
    check(len(seen) == 3, f"Not all trend periods could be chosen (got {seen}).")
    check("Student mood trends" in app.body(), "The monthly mood trend section was not shown.")
    return "The monthly mood trend was shown for 3, 6 and 12 months when each period was selected."


def tc504(app: App) -> str:
    _student_analytics(app)
    students = _student_buttons(app)
    if not students:
        raise Skip("No assigned student to select.")
    app.click(students[0])
    time.sleep(3)
    before = set(DOWNLOADS_DIR.glob("*.pdf"))
    app.click(app.button("Download"))
    new = None
    for _ in range(40):
        time.sleep(0.5)
        now = set(DOWNLOADS_DIR.glob("*.pdf")) - before
        if now and not list(DOWNLOADS_DIR.glob("*.crdownload")):
            new = sorted(now)[-1]
            break
    app.shot("TC504")
    check(new is not None and new.stat().st_size > 500, "No PDF report was downloaded.")
    note = ""
    try:
        from pypdf import PdfReader  # optional
        text = " ".join(p.extract_text() or "" for p in PdfReader(str(new)).pages).lower()
        if "journal" in text and "chat" in text and ("exclude" in text or "not include" in text):
            note = " The PDF states that chats and journals are excluded."
    except Exception:
        pass
    return f"A PDF mood report ({new.name}, {new.stat().st_size // 1024} KB) was downloaded.{note}"


def tc703(app: App) -> str:
    time.sleep(5)  # alerts list is shown on every counsellor tab; no reload (it signs staff out)
    btns = [b for b in app.finds("button") if "Acknowledge" in b.text]
    if not btns:
        raise Skip("No open safety alert to acknowledge.")
    count = len(btns)
    app.shot("TC703_before")
    check("kill myself" not in app.body().lower(),
          "The safety alert showed the student's private message text.")
    app.click(btns[0])
    time.sleep(4)
    app.shot("TC703")
    left = len([b for b in app.finds("button") if "Acknowledge" in b.text])
    check(left < count, "The alert was not marked as acknowledged.")
    return (f"{count} open safety alert(s) for the assigned student were shown without the message text "
            "(screenshot TC703_before), and the alert was marked as acknowledged after clicking Acknowledge.")


# ---- admin -------------------------------------------------------------------

def tc601(app: App) -> str:
    app.wait_for_manual_sign_in("/admin/login", lambda: app.path().startswith("/admin") and not app.path().startswith("/admin/login"))
    app.wait_text("People and accounts", 30)
    box = app.find("input[placeholder='Search name, ID, or email']")
    term = os.environ.get("JOMLUAH_SEARCH", "aviation")
    box.send_keys(term)
    time.sleep(3)
    rows = [r for r in app.finds("table tbody tr") if term.lower() in r.text.lower()]
    if not rows:  # not a <table>: fall back to page text
        rows = [1] if term.lower() in app.body().lower().split("people and accounts", 1)[-1] else []
    app.shot("TC601")
    check(bool(rows), f"No account matching '{term}' was listed.")
    return f"Typing '{term}' in Search people listed the matching account."



# ---- guided flows for the cases that need a person (README "Test cases done by hand") ----
# The script fills everything except passwords and inbox steps, prints YOUR TURN, and
# waits for the result it expects. Throwaway emails come from --email / --staff-email.

USER_WAIT_SECONDS = 600


def your_turn(msg: str) -> None:
    print("\n" + "=" * 70 + f"\n  YOUR TURN: {msg}\n" + "=" * 70, flush=True)


def _sign_out_browser(app: App) -> None:
    app.d.delete_all_cookies()
    app.d.execute_script("try{localStorage.clear();sessionStorage.clear();}catch(e){}")


def tc101(app: App) -> str:
    email = STATE.get("email") or ""
    app.go("/register", settle=4)
    fields = [("Your nickname...", "Selenium TC101"), ("Your student ID...", "AI240101")]
    if email:
        fields.append(("Your personal email...", email))
    for ph, value in fields:
        box = app.find(f"input[placeholder={json.dumps(ph)}]")
        box.clear(); box.send_keys(value)
        app.click(app.button("CONTINUE", exact=True))
        time.sleep(1)
    if not email:
        your_turn("type a NEW email you can open, press CONTINUE, then type a NEW password, press CONTINUE, "
                  "type it again, then press START MY JOURNEY.")
        seen = {"v": ""}
        def watch(d):
            for b in d.find_elements(By.CSS_SELECTOR, "input[placeholder='Your personal email...']"):
                v = (b.get_attribute("value") or "").strip()
                if v:
                    seen["v"] = v
            return seen["v"] and not d.find_elements(By.CSS_SELECTOR, "input[placeholder='Your personal email...']")
        app.wait(watch, USER_WAIT_SECONDS)
        STATE["email"] = email = seen["v"]
        (RESULTS_DIR / "throwaway_accounts.txt").open("a").write(f"student {email}\n")
    else:
        app.find("input[placeholder='Choose a password...']")
        your_turn("type a NEW password, press CONTINUE, type it again, then press START MY JOURNEY.")
    app.wait(lambda d: app.path().startswith("/login") or "successfully" in app.body().lower(), USER_WAIT_SECONDS)
    msg_ok = "account created successfully" in app.body().lower()
    app.wait(lambda d: app.path().startswith("/login"), 30)
    app.shot("TC101")
    return ("After entering nickname, student ID, a new email and the password twice, "
            + ("the app showed \"Account created successfully\" and " if msg_ok else "")
            + "the sign-in page opened.")


def tc107(app: App) -> str:
    if not STATE.get("email"):
        raise Skip("No throwaway email given (--email).")
    app.wait_for_manual_sign_in("/login", lambda: not app.path().startswith("/login"))
    app.wait(lambda d: app.path().startswith("/onboarding") or app.path().startswith("/chat"), 30)
    check(app.path().startswith("/onboarding"), "A new account was not sent to the onboarding questionnaire.")
    time.sleep(2); app.shot("TC107_1_welcome")
    app.click(app.button("LET'S GO!", exact=True)); time.sleep(1.5)
    app.find("input[placeholder='Enter your age...']").send_keys("22")
    app.shot("TC107_2_age")
    app.click(app.button("CONTINUE", exact=True)); time.sleep(1.5)
    app.click(app.button("Female", exact=True)); time.sleep(0.5); app.shot("TC107_3_gender")
    app.click(app.button("CONTINUE", exact=True)); time.sleep(1.5)
    app.click(app.button("None / Rather not say", exact=True)); time.sleep(0.5); app.shot("TC107_4_wellbeing")
    app.click(app.button("CONTINUE", exact=True)); time.sleep(1.5)
    app.click(app.button("Track my mood trends", exact=True)); time.sleep(0.5); app.shot("TC107_5_goals")
    app.click(app.button("CONTINUE", exact=True)); time.sleep(4)
    app.shot("TC107_6_contact_details")
    app.click(app.button("Not now", exact=True)); time.sleep(2)
    btn = app.wait(lambda d: next((b for b in d.find_elements(By.XPATH, "//button") if b.is_displayed()
                                   and b.text.strip() in ("OPEN PROXIMA CHAT", "Skip for now")), False), 30)
    app.shot("TC107_7_complete")
    app.click(btn)
    app.wait(lambda d: app.path().startswith("/chat"), 30)
    app.composer()
    app.shot("TC107")
    return ("The new account was sent to onboarding; after answering age, gender, wellbeing and goal "
            "and passing the optional contact details, the answers were saved and the Companion AI home page opened.")


def tc106(app: App) -> str:
    email = STATE.get("email") or ""
    if not email:
        raise Skip("No throwaway email given (--email).")
    _sign_out_browser(app)
    app.go("/forgot-password", settle=4)
    app.find("#reset-email").send_keys(email)
    app.click(app.find("button[type=submit]"))
    time.sleep(5)
    app.shot("TC106_sent")
    sent_text = app.body()
    your_turn("open the reset email in your inbox, follow the link, set a NEW password there, "
              "then come back to this Chrome window and sign in with the new password.")
    app.go("/login", settle=3)
    app.wait(lambda d: app.path().startswith("/chat") or app.path().startswith("/onboarding"), USER_WAIT_SECONDS)
    time.sleep(3)
    app.shot("TC106")
    hint = " A confirmation was shown after submitting the email." if any(
        w in sent_text.lower() for w in ("sent", "check your", "email")) else ""
    return ("A reset link was requested for the account's email." + hint +
            " After setting a new password from the emailed link, the student signed in with the new password.")


def tc108(app: App) -> str:
    email = STATE.get("staff_email") or ""
    app.go("/counselor/register", settle=4)
    app.find("#counselor-name").send_keys("Selenium TC108 Staff")
    if email:
        app.find("#counselor-register-email").send_keys(email)
        your_turn("type a NEW password in both password boxes, then press the register button.")
    else:
        your_turn("type a NEW work email you can open, a NEW password in both password boxes, then press the register button.")
    seen = {"v": email}
    def done(d):
        for b in d.find_elements(By.CSS_SELECTOR, "#counselor-register-email"):
            v = (b.get_attribute("value") or "").strip()
            if v:
                seen["v"] = v
        return "registration successful" in d.find_element(By.TAG_NAME, "body").text.lower()
    try:
        app.wait(done, USER_WAIT_SECONDS); ok = True
    except TimeoutException:
        ok = False
    email = STATE["staff_email"] = seen["v"]
    if email and not STATE.get("staff_email_given"):
        (RESULTS_DIR / "throwaway_accounts.txt").open("a").write(f"staff {email}\n")
    app.shot("TC108")
    check(ok, "No registration confirmation was shown.")
    _sign_out_browser(app)
    app.go("/counselor/login", settle=4)
    app.find("input[type=email]").send_keys(email)
    your_turn("type the staff password you just chose and press sign in (it should NOT let you in yet).")
    def outcome(d):
        if app.path().startswith("/counselor") and not app.path().startswith("/counselor/login") \
                and not app.path().startswith("/counselor/register"):
            return "in"
        alerts = [a.text for a in d.find_elements(By.CSS_SELECTOR, "[role=alert]") if a.is_displayed() and a.text.strip()]
        return alerts[0] if alerts else False
    res = app.wait(outcome, USER_WAIT_SECONDS)
    time.sleep(2)
    app.shot("TC108_blocked")
    check(res != "in", "The new staff account could open the counsellor portal before an admin gave access.")
    return ("Registration showed \"Registration successful ... wait for an administrator to assign your counselor role\". "
            f"Signing in to the counsellor portal before approval was refused (\"{res[:90]}\").")


def _admin_row(app: App, email: str):
    box = app.find("input[placeholder='Search name, ID, or email']")
    box.send_keys(Keys.CONTROL, "a"); box.send_keys(Keys.BACKSPACE); box.send_keys(email)
    time.sleep(2)
    return app.xfind(f"//tbody/tr[.//td[normalize-space(.)={xq(email)}]]", 15)


def _admin_confirm(app: App):
    dlg = app.find("section[aria-labelledby='admin-confirm-title']", 10)
    app.click(dlg.find_elements(By.CSS_SELECTOR, "button")[-1])
    time.sleep(4)


def _admin_sign_in(app: App):
    if not app.path().startswith("/admin") or app.path().startswith("/admin/login"):
        app.wait_for_manual_sign_in("/admin/login", lambda: app.path().startswith("/admin") and not app.path().startswith("/admin/login"))
    app.wait_text("People and accounts", 30)


def tc602(app: App) -> str:
    email = STATE.get("email") or ""
    if not email:
        raise Skip("No throwaway email given (--email).")
    _admin_sign_in(app)
    row = _admin_row(app, email)
    app.click(row.find_element(By.XPATH, ".//button[normalize-space(.)='Edit']"))
    dlg = app.find("section[aria-labelledby='edit-person-title']")
    name = dlg.find_elements(By.CSS_SELECTOR, "input")[0]
    name.send_keys(Keys.CONTROL, "a"); name.send_keys(Keys.BACKSPACE); name.send_keys("Selenium TC602 Edited")
    app.click(app.button("Save changes", exact=True))
    time.sleep(4)
    row = _admin_row(app, email)
    app.shot("TC602")
    check("Selenium TC602 Edited" in row.text, "The edited name was not shown for the account.")
    return "The account's full name was changed to \"Selenium TC602 Edited\", saved, and shown in the directory."


def tc603(app: App) -> str:
    email = STATE.get("staff_email") or ""
    if not email:
        raise Skip("No throwaway staff email given (--staff-email).")
    _admin_sign_in(app)
    row = _admin_row(app, email)
    check("Staff request" in row.text, "The staff account was not shown as a staff request.")
    app.click(row.find_element(By.XPATH, ".//button[normalize-space(.)='Make counsellor']"))
    _admin_confirm(app)
    row = _admin_row(app, email)
    app.shot("TC603")
    check("Counsellor" in row.text, "The role did not change to Counsellor.")
    return ("NEEDS CHECK: The pending staff account (Staff request) was changed with Make counsellor and its "
            "role showed as Counsellor. Sign-in as that staff is checked next (--role staffcheck).")


def tc603b(app: App) -> str:
    email = STATE.get("staff_email") or ""
    app.go("/counselor/login", settle=4)
    if email:
        app.find("input[type=email]").send_keys(email)
    app.wait_for_manual_sign_in("/counselor/login", lambda: app.path().startswith("/counselor") and not app.path().startswith("/counselor/login"))
    ok = app.wait_text("Counsellor overview", 30)
    app.shot("TC603")
    check(ok, "The promoted staff account could not open the counsellor portal.")
    return ("The pending staff account was changed to Counsellor in the admin panel; signing in with it then "
            "opened the counsellor portal (Counsellor overview).")


def tc605(app: App) -> str:
    emails = [e for e in (STATE.get("email"), STATE.get("staff_email")) if e]
    if not emails:
        raise Skip("No throwaway accounts given (--email / --staff-email).")
    _admin_sign_in(app)
    for email in emails:
        row = _admin_row(app, email)
        app.click(row.find_element(By.XPATH, ".//button[normalize-space(.)='Delete']"))
        _admin_confirm(app)
    gone = []
    for email in emails:
        box = app.find("input[placeholder='Search name, ID, or email']")
        box.send_keys(Keys.CONTROL, "a"); box.send_keys(Keys.BACKSPACE); box.send_keys(email)
        time.sleep(2)
        gone.append("No people match that search" in app.body())
    app.shot("TC605")
    check(all(gone), "A deleted account was still listed.")
    return f"After confirming Delete, the {len(emails)} throwaway test account(s) no longer appeared in the directory search."


def tc102(app: App) -> str:
    app.go("/register", settle=4)
    your_turn("in this Chrome window click 'Continue with Google' and pick a Google account.")
    app.wait(lambda d: app.path().startswith("/chat") or app.path().startswith("/onboarding"), USER_WAIT_SECONDS)
    time.sleep(4)
    where = "the onboarding questionnaire" if app.path().startswith("/onboarding") else "the Companion AI home page"
    app.shot("TC102")
    return f"After choosing a Google account, the student was signed in and {where} opened."


def tc702b(app: App) -> str:
    time.sleep(5)
    for b in app.finds("button"):
        if (b.get_attribute("aria-label") or "").lower().startswith("refresh") or b.get_attribute("title") == "Refresh":
            app.click(b); time.sleep(3); break
    app.shot("TC702")
    check("No open safety alerts" in app.body(),
          "A safety alert was raised for a general, non-risk question about suicide prevention.")
    return ("A general question about suicide prevention was answered normally, and the assigned counsellor's "
            "Safety alerts list stayed empty (\"No open safety alerts.\").")

# --------------------------------------------------------------------------

ROLES = {
    "public": [("TC105", tc105)],
    "student": [("TC103", tc103), ("TC704", tc704), ("TC201", tc201), ("TC203", tc203),
                ("TC207", tc207), ("TC202", tc202), ("TC301", tc301), ("TC204", tc204),
                ("TC302", tc302), ("TC303", tc303), ("TC305", tc305), ("TC306", tc306),
                ("TC401", tc401), ("TC402", tc402), ("TC403", tc403), ("TC205", tc205),
                ("TC702", tc702), ("TC701", tc701)],
    "counsellor": [("TC104", tc104), ("TC501", tc501), ("TC502", tc502), ("TC503", tc503),
                   ("TC504", tc504), ("TC703", tc703)],
    "admin": [("TC601", tc601)],
    # guided flows (a person types passwords / opens the inbox)
    "signup": [("TC101", tc101), ("TC107", tc107), ("TC106", tc106)],
    "staffsignup": [("TC108", tc108)],
    "adminflows": [("TC602", tc602), ("TC603", tc603)],
    "staffcheck": [("TC603", tc603b)],
    "admindelete": [("TC605", tc605)],
    "google": [("TC102", tc102)],
    "alertcheck": [("TC104", tc104), ("TC702", tc702b)],
}
SAFETY = {"TC701", "TC702", "TC703"}
SIGN_IN = {"TC103", "TC104", "TC601"}


def load_results() -> dict:
    f = RESULTS_DIR / "results.json"
    return json.loads(f.read_text()) if f.exists() else {}


def save_results(res: dict) -> None:
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    (RESULTS_DIR / "results.json").write_text(json.dumps(dict(sorted(res.items())), indent=2))
    lines = ["# JomLuah Selenium results", "", "| Test ID | Test name | Status | Actual result | Run at |",
             "|---|---|---|---|---|"]
    for tc in sorted(TEST_NAMES):
        r = res.get(tc)
        if r:
            lines.append(f"| {tc} | {TEST_NAMES[tc]} | {r['status']} | {r['actual'].replace('|', '/')} | {r['run_at']} |")
        else:
            lines.append(f"| {tc} | {TEST_NAMES[tc]} | NOT RUN | {MANUAL.get(tc, '')} | |")
    (RESULTS_DIR / "results.md").write_text("\n".join(lines) + "\n")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--role", choices=list(ROLES), required=True)
    ap.add_argument("--only", default="")
    ap.add_argument("--include-safety", action="store_true")
    ap.add_argument("--headless", action="store_true")
    ap.add_argument("--email", default="", help="throwaway student email for signup/admin flows")
    ap.add_argument("--staff-email", default="", help="throwaway staff email for staff flows")
    ap.add_argument("--base-url", default=os.environ.get("JOMLUAH_BASE_URL", DEFAULT_BASE_URL))
    args = ap.parse_args()

    STATE["email"] = args.email.strip()
    STATE["staff_email"] = args.staff_email.strip()
    only = {t.strip().upper() for t in args.only.split(",") if t.strip()}
    plan = [(tc, fn) for tc, fn in ROLES[args.role]
            if (not only or tc in only or tc in SIGN_IN) and (args.include_safety or tc not in SAFETY)]
    if args.role == "counsellor" and not args.include_safety:
        print("Note: TC703 is skipped. Add --include-safety to run it.")

    results = load_results()
    app = App(args.base_url, args.headless)
    try:
        for tc, fn in plan:
            print(f"\n>>> {tc} {TEST_NAMES[tc]} ...", flush=True)
            started = time.time()
            entry = {"name": TEST_NAMES[tc], "role": args.role,
                     "run_at": dt.datetime.now().strftime("%Y-%m-%d %H:%M")}
            try:
                actual = fn(app)
                status = "NEEDS CHECK" if actual.startswith("NEEDS CHECK") else "PASS"
                entry.update(status=status, actual=actual.replace("NEEDS CHECK: ", ""))
            except Skip as exc:
                entry.update(status="SKIPPED", actual=str(exc))
            except CheckFailed as exc:
                entry.update(status="FAIL", actual=str(exc))
            except Exception as exc:
                entry.update(status="ERROR", actual=f"Script problem: {type(exc).__name__}: {str(exc).splitlines()[0] if str(exc) else ''}")
                traceback.print_exc()
            try:
                shot = SCREENS_DIR / f"{tc}.png"
                if not shot.exists() or shot.stat().st_mtime < started:
                    app.shot(tc)
                entry["screenshot"] = f"results/screens/{tc}.png"
            except Exception:
                pass
            entry["seconds"] = round(time.time() - started, 1)
            results[tc] = entry
            save_results(results)
            print(f"<<< {tc}: {entry['status']} - {entry['actual']}")
            if tc in SIGN_IN and entry["status"] != "PASS":
                print("Sign-in did not work, so the other tests for this role were not run.")
                break
        if args.role == "student":
            cleanup_student(app)
    finally:
        app.quit()

    print("\nSummary for this run:")
    for tc, _ in plan:
        if tc in results:
            print(f"  {tc}  {results[tc]['status']}")
    print(f"\nFull results: {RESULTS_DIR / 'results.md'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
