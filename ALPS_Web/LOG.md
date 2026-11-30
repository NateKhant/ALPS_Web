# ALPS website: log

Decisions, plans and changes for the ALPS (AI Literacy for Students) assessment website.
Newest entries at the top of each section.

---

## Open questions

- [ ] **Students who never use AI and Part A.** The Part A stem is "When I use generative AI for my studies…". A student who answers *Never* on the info page still has to answer all 6 items now. Options:
  - skip Part A for them
  - add a "Not applicable" option
  - keep it as it is, and treat their Part A answers as missing in the analysis
- [ ] **Consent page.** Not needed for now. The researcher will provide the text later and it will go before the info page.
- [ ] **Estimated time** on the home page says 25–35 min. Update it after the pilot.

---

## Decisions

### 2026-11-29: Structure and design (agreed in discussion)

**Flow:** Home (Start) → About you → Part A → Part B intro → Part B (40 items) → Review → Submit → Results.
Steps only move forward. Students can't return to earlier steps, and the browser Back button is blocked during the test. Once Part B starts, Part A is locked.

**About you (all required):**
- age (15–99)
- gender: Female / Male / Non-binary / Prefer not to say
- university (free text)
- major/program (free text)
- attended an AI-related course before (Yes/No)
- AI use frequency, 5 points: Never / Less than once a month / Monthly / Weekly / Daily
  - The frequency question asks about *generative AI tools (e.g., ChatGPT)* to match the Part A stem.
- No year of study.

**Part A (6 items, all required):**
- All 6 items on one page, under the shared stem.
- 5-point scale, labelled only at the ends: 1 = Almost never, 5 = Almost always (Hou et al., 2025).
- Item order is randomised for each student, and the order is recorded.
- Subscale names (Reflective Use / Cautious Use) are not shown.
- Part A comes before Part B so that the knowledge test can't inflate self-reported Cautious Use.

**Part B (40 items, all required):**
- One item per screen. There is a question palette ("All questions"), a flag button, and Previous/Next.
- A review screen lists unanswered and flagged items. The student must confirm before submitting.
- **Item order:** fully mixed across constructs, in a random order for each student.
  - This avoids context and priming effects that inflate correlations within a construct (which would bias CFA/IRT).
  - It spreads fatigue and position effects evenly across items.
  - It separates items that cue each other (e.g., ML04/ML05; ML02/ML06 have the same options).
  - Each item's position is recorded.
- **Option order:** A–C shuffled for each student and item. "D. I don't know" is always last.
  - Letters shown on screen are relabelled A–C. Data stores the original letter, plus `opt_order`.
- **Construct titles are not shown** during the test, because they cue the expected answer:
  - "Ethics" points to the socially desirable option.
  - "Critical Evaluation" primes scepticism.
  - "ML Foundations" may put off non-technical students and push up IDK.
  - Only "Question n of 40" is shown. Construct names appear only on the results page.
- **Confidence:** "How confident are you in your answer?" with two options, Confident / Not confident.
  - If IDK is chosen, the confidence question is disabled, with a note, and saved as Not confident (0).
  - Switching from IDK to an answer asks for confidence again.
  - Switching between A–C keeps the confidence rating that was already given.
  - Next is enabled only after both an answer and, where needed, a confidence rating are given.
- Instructions ask students not to use AI tools, search or notes.

**Results page:** total score and a score per construct (correct = 1; wrong or IDK = 0). Correct answers are **not** shown, so the items stay usable once the test is public.

**Timing (no time limit):**
- Server timestamps at Start and Submit.
- Client-side durations for the info page, Part A, Part B and the whole test.
- Per-item visible time, added up across visits, with the number of visits.
- First answer and number of answer changes.
- Number of tab or app switches during Part B, and the total time spent away.

**Privacy:** fully anonymous. A random session ID is the only identifier. No name, email or student ID is collected.

**Resume:** progress is saved in the browser's localStorage, so a reload or accidental close resumes on the same device. Unfinished sessions older than 12 hours are dropped.

**Admin:** `/admin`, password-protected (`ADMIN_PASSWORD`). Shows how many students started and completed, median time and mean total. Offers Wide and Long CSV downloads.

### 2026-11-29: Technology
*Superseded in part by v0.2.0 (see the change log): the app is now a single Next.js project.*
- React (Vite) frontend and SQLite (via `@libsql/client`), as the DevOps friend suggested.
- **Vercel note:** Vercel's filesystem doesn't keep files, so a SQLite file can't be stored there.
  - Local pilot: `data/alps.db` file.
  - Online: Turso (hosted SQLite/libSQL), with the same code, set through environment variables.
- The API logic sits in `server/handlers.js` and is shared by:
  - `api/*.js` (Vercel serverless functions)
  - `local-server.js` (Express server for the pilot, reachable on the LAN, prints a QR code for phones)
- The answer key is server-only (`server/key.js`). Scoring happens on the server, and the browser bundle has no answers (verified).
- The items come from the Item Draft spreadsheets through `scripts/convert_items.py`, which uses the standard library only. Re-run it with `npm run items`.

---

## Change log

### 2026-11-30: linter, test suite, CI
- **Linter:** ESLint with the Next.js rules (`npm run lint`). One rule is turned off: the one that wants quotes in page text written as `&quot;`.
- **TypeScript pinned to version 6.** Version 7 is out, but the linter's TypeScript support does not work with it yet. Move to 7 when `typescript-eslint` supports it.
- **Test suite:** the one-off functional test is now a Playwright suite in `tests/e2e/` (23 tests, `npm run test:e2e`). It runs against its own copy of the app with an empty database in a temporary folder.
- **CI:** `.github/workflows/ci.yml` at the top of the repository runs lint, type-check, an item-bank check, build and the tests on every pull request and push to `main`.
  - The item-bank check regenerates `content/item-bank.json` from the spreadsheets and fails if it differs from the committed file. The spreadsheets were removed from the repository on 2026-11-30, so the check is skipped unless they are committed again.
  - CI needs no secrets.
- **Hosting decision:** Vercel for the site, Turso (hosted SQLite) for the database, with separate databases for production and preview. Aiven was considered and dropped because it has no SQLite, so it would mean moving to PostgreSQL. Setup steps are in `docs/deployment.md`.

### 2026-11-30: save indicator, logging, functional test
- **Save indicator:** a status line under the header during the test says the answers are saved on this device. It turns into a warning when the browser cannot store anything (private mode, storage blocked or full), which used to fail silently.
- **Logging:** `var/log/access.log` (one line per API request) and `var/log/error.log` (refused requests with the reason, server failures with a stack trace, errors from students' browsers). The folder is set with `LOG_DIR`. No password, answers or IP addresses are logged. Details in the README.
  - New endpoint `POST /api/client-error`, used by the browser to report its own errors.
- **Functional test:** 105 checks, all passing, run in headless Chrome at phone size against a copy of the app with its own empty SQLite database.
  - Student flow: form validation, Part A, all 40 Part B items with planned right, wrong and IDK answers, flag, palette, review, results.
  - Saving: values restored after reload at each step, answering with the connection off, a failed submit that keeps the answers and succeeds on retry, the 12-hour expiry.
  - Database: every stored value compared with what was entered, including option letters, confidence, positions, option order, change counts and timing.
  - Server rules: repeat submit cannot overwrite, incomplete or invalid submissions rejected, unknown session, malformed request.
  - Admin: wrong and correct password, statistics compared with the database, both CSV files compared value by value, log out.
  - Answer key absent from the page and its scripts. Log files written with the expected lines.
- **Known gap confirmed by the test:** the same browser can start a second test after finishing. Repeat attempts are not blocked.

### 2026-11-30: v0.2.0, restructured as one Next.js app
- **Why:** the first version wired React (Vite), Express and Vercel functions together by hand, in four separate places. More features are planned, so everything now sits in one framework with one layout.
- **Framework:** Next.js (App Router) with TypeScript. Pages and API live in `src/app/`. `api/`, `server/`, `local-server.js`, `vercel.json` and the Vite files are gone.
- **API contract:** every endpoint is described once in `src/contracts/endpoints.ts`. The server validates input and output against it, and the browser calls it through `callApi()`. Addresses did not change (`/api/start`, `/api/submit`, `/api/admin/stats`, `/api/admin/export`).
- **Settings:** the admin password and database location come from `.env` (`ADMIN_PASSWORD`, `DATABASE_URL`, `DATABASE_AUTH_TOKEN`), read in one place, `src/server/env.ts`. `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` were renamed to the two `DATABASE_` names.
- **Item bank:** the two generated JavaScript files (`src/data/items.js`, `server/key.js`) are replaced by one file, `content/item-bank.json`, holding the items and the answer key. It is read on the server only, and the browser receives a copy without the answers. Checked: the content is identical to v0.1.0, and the answer key is not in the page or the browser bundle.
- **Item bank version:** the file has a `version` (a fingerprint of its content). It is saved with each response in a new `item_bank_version` column and added as the last column of the wide CSV. Existing databases get the column automatically.
- **Behaviour changes:**
  - Submissions are checked more strictly (for example, counts must be whole numbers). Fields the app does not know are dropped rather than stored.
  - An unknown export format now returns an error instead of falling back to wide.
  - If a student's saved data lacks an item (a later item revision), the export leaves those cells blank instead of failing.
- **Tested:**
  - API: start, submit, scoring, repeat submit, rejected incomplete submissions, admin password, both CSV exports.
  - Headless Chrome at phone size (390×844): full run from Start to Results, IDK disables confidence, Next blocked until confidence is given, reload resumes on the same question, flag and review, admin login.

### 2026-11-29: v0.1.0, first working version
- Created `Research/ALPS_Web/`. Built all pages, the API, the database, CSV export and the admin page.
- Items loaded from the Item Draft v1 spreadsheets, including the researcher's update that removed Thailand-specific wording from GI08 and CE07. Part A: 6 items. Part B: 40 items (GA 6, ML 10, GI 8, CE 8, ET 8).
- Fixed a crash on current Chrome. Chrome's `window.scrollTo()` now returns a Promise, which React treated as an effect cleanup.
- **Tested** in headless Chrome at phone size (390×844):
  - full run from Start to Results
  - IDK disables confidence
  - Next stays blocked until confidence is given
  - Back button blocked
  - reload resumes on the same question with answers kept
  - flag and palette work
  - review blocks submitting until every item is complete
  - server rejects incomplete submissions; a repeat submit returns the stored result
  - wrong admin password rejected; both CSVs export
  - Test data was deleted afterwards.

---

## Next steps (proposed)
- Researcher tries the full flow on a phone and on a laptop. Collect wording changes.
- Decide the open questions above (non-users and Part A, consent page).
- Run a small dry run on the LAN (2–3 phones) before the real pilot. Check the Wi-Fi allows device-to-device connections.
- Before going online: create the Turso and Vercel accounts and follow `docs/deployment.md`. Decide how to stop repeat attempts (one-time codes, or a scrambled student ID).
