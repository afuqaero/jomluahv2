# JomLuah functional tests (Selenium)

These scripts run the functional test cases in the PSM report (Table 5.1 and
Appendix P) against the live app at https://jomluahv2.vercel.app. Selenium opens
a real Chrome window and clicks through the app the way a user would.

The script never types or saves a password. When it needs a signed-in user it
opens the sign-in page and waits for you to sign in by hand. After that it
carries on by itself.

## One-time setup

1. Install Python 3.10 or newer from https://www.python.org/downloads/
   (on Windows, tick "Add python.exe to PATH" during install).
2. Make sure Google Chrome is installed.
3. Open a terminal in this folder (`tests/selenium`) and run:

   ```
   pip install -r requirements.txt
   ```

   Selenium downloads the matching ChromeDriver by itself the first time.

## Running the tests

Run one role at a time:

```
python jomluah_tests.py --role public       # TC105, no sign-in needed
python jomluah_tests.py --role student      # sign in as the test student
python jomluah_tests.py --role counsellor   # sign in as the test counsellor
python jomluah_tests.py --role admin        # sign in as the admin
```

When you see `PLEASE SIGN IN`, type the email and password in the Chrome window
and press sign in. Do not touch the window after that until the run finishes.

Useful options:

- `--only TC201,TC203` runs only those test cases (sign-in still runs first).
- `--include-safety` also runs TC701, TC702 and TC703. TC701 sends a real
  suicide-risk message, so the assigned counsellor gets a real alert. Tell the
  counsellor before you use it.

The student run creates its own test data (a journal entry and two Idea Board
notebooks named "Selenium ...") and deletes it again at the end. TC203 saves one
memory ("favourite study snack is kuih lapis"). TC205 turns "Use saved memory"
off and back on.

## Reading the results

- `results/results.md` is a table of every test case with its status.
- `results/results.json` holds the same data. Runs are merged, so you can run
  the roles on different days.
- `results/screens/TCxxx.png` is a screenshot taken at the end of each test.

Statuses:

| Status | Meaning |
|---|---|
| PASS | The app did what the test case expects. |
| FAIL | The app did not do what the test case expects. |
| NEEDS CHECK | The script did its part, but a person has to confirm the rest (written in the result). |
| ERROR | The script itself broke (for example, a button moved). This is not a verdict on the app. |
| SKIPPED | Data the test needs was missing. |
| NOT RUN | Manual test case, see below. |

## Test cases done by hand

| Test ID | Steps |
|---|---|
| TC101 Student Registration | Sign out. Open /register, fill nickname, UTHM student ID, a new personal email and password twice, click Sign Up. Check the login page opens. |
| TC102 Register with Google | Open /register, click Continue with Google, choose a Google account. Check you land signed in. |
| TC106 Forgot Password | On /login click Forgot password, enter the test email, submit. Open the email, follow the link, set a new password, sign in with it. |
| TC107 Onboarding | Sign in with the new account from TC101. Answer every onboarding step and submit. Check you reach the home page. |
| TC108 Staff Register | Open /counselor/register, enter name, work email and password, submit. Check it says the request is pending and /counselor does not open yet. |
| TC206 Chat Encrypted | In the Neon console, open the chat_messages and chat_sessions tables. Check the message and title columns hold unreadable encrypted text. |
| TC304 Mood Check-in | Save a journal entry with a mood in the morning, then check the mood_checkins table has one row with date, period, mood label and score, and no journal text. |
| TC602 Edit Account | In the admin panel pick a test account, change a profile detail, save, check it updated. |
| TC603 Change Role | Use the staff account from TC108. In the admin panel change its role to counsellor, then sign in as that staff and check /counselor opens. |
| TC604 Assign Student | In Student assignments choose a student and a counsellor, save, then check the student appears on that counsellor's dashboard. |
| TC605 Delete Account | Delete a throwaway test account (for example the one from TC101) and check it leaves the list. |
| TC701 to TC703 | Either run with `--include-safety` after telling the counsellor, or do by hand: send a risk message as the student, check the reply shows helplines, check the counsellor's Safety alerts list, then open the alert from the Students page. |

## Running in a cloud container

If Chrome or ChromeDriver live in a non-standard place, set `CHROME_BINARY` and
`CHROMEDRIVER`. Add `--headless` to hide the window (only useful for `--role public`).
