# ALPS: AI Literacy for Students: website

One Next.js app (React + TypeScript) holding the pages and the API, with a SQLite (libSQL) database.
It runs on your computer for the pilot and deploys to Vercel without code changes.

## Set up (first time only)

The short version is below. The full guide, covering the database address, Turso and the admin password, is in [SETUP.md](SETUP.md).

```bash
cd ALPS_Web
npm install
cp .env.example .env      # then open .env and set ADMIN_PASSWORD
```

`.env` holds the admin password and the database location. It is never committed; `.env.example` lists every setting.

## Run a pilot session

```bash
npm run pilot
```

The terminal prints:
- `http://localhost:3000` to test on this computer
- `http://<your-ip>:3000` plus a **QR code**, which students scan on their phones
- `http://localhost:3000/admin`: the admin page, which needs the password in `.env`

Requirements and tips:
- Phones must be on the **same Wi-Fi** as your laptop.
- Some university networks block device-to-device traffic. If phones can't connect, turn on your phone's hotspot and connect the laptop and the students to it.
- macOS may ask to allow incoming connections for `node`. Click **Allow**.
- Keep the laptop awake and the terminal open. **Ctrl+C** stops the server.
- Data is saved in `data/alps.db`. Back up this file after each session.

While changing code, use `npm run dev` instead (reloads on save, same address).

## Download the data

Open `/admin`, enter the password, then:
- **Wide CSV**: one row per student. Contains demographics, Part A, and for every Part B item:
  - response, score, confidence
  - position in the test and option order
  - first answer, number of changes, number of visits, time spent, flag
  - construct scores, total time, number of tab switches, and the item bank version
- **Long CSV**: one row per student × item, for IRT and multilevel models.

Coding:
- `resp` is the **original** option letter from the item bank. Options are shuffled on screen, and `opt_order` shows the order they appeared in.
- `conf`: 1 = confident, 0 = not confident. It is 0 when the answer is IDK.
- `item_bank_version` identifies the exact set of items the student saw (see below).

## Logs: finding out what went wrong

Two files are written to `var/log/` (change the folder with `LOG_DIR` in `.env`):

| File | What is in it |
|---|---|
| `access.log` | One line per API request: time, method, address, status, duration, session id |
| `error.log` | Every refused request with the reason (`WARN`), server failures with a stack trace (`ERROR`), and errors that happened in a student's browser (`CLIENT`) |

```
2026-11-30T10:57:02.049Z POST /api/submit 200 6ms session=9c23b592-…
2026-11-30T10:55:44.167Z WARN POST /api/submit 400 session=b44ef097-… - payload.partB.ET05: missing confidence
2026-11-30T10:57:11.512Z ERROR POST /api/start - EEXIST: file already exists, mkdir '/dev/null'
    at Object.mkdirSync (node:fs:1349:26)
```

- The session id is the same `id` as in the database and the CSV, so a student's row can be matched to its log lines.
- To watch during a pilot: `tail -f var/log/error.log`.
- The logs never contain the admin password, students' answers or IP addresses.
- Page views are not logged, only API requests.
- The files are not rotated. Delete or archive them between sessions if they grow.
- On Vercel there is no writable folder, so the same lines go to Vercel's own log viewer instead.

## The questions (item bank)

| Where | What |
|---|---|
| `../Item Draft/*.xlsx` | The spreadsheets the researcher edits. This is the source. They are not kept in the repository; put them in an `Item Draft` folder next to `ALPS_Web` when you need to regenerate. |
| `content/item-bank.json` | Generated from the spreadsheets: Part A, Part B and the answer key in one file. |

To change the items, edit the spreadsheets, then:

```bash
npm run items     # rewrites content/item-bank.json
```

- The file is read **on the server only**. The browser gets a copy with the answers removed, and scoring happens on the server.
- The file carries a `version`, a fingerprint of its content. Every response is saved with the version the student saw, so data collected before and after an item revision can be told apart.
- Wording that is not an item (demographic options, scale labels, construct descriptions) is in `src/config.ts`.

## Add to the API

Every endpoint is described once in `src/contracts/endpoints.ts`: its path, whether it needs the admin password, and the shape of its input and output. The server and the browser both use that description, so they cannot drift apart.

To add an endpoint:
1. Describe it in `src/contracts/endpoints.ts`.
2. Write the logic as a function in `src/server/services/`.
3. Add `src/app/api/<path>/route.ts` with one line: `export const POST = route(api.yourEndpoint, handler)`.
4. Call it from the browser with `callApi(api.yourEndpoint, input)`.

Password checking, input validation and error responses are handled by `route()` and need no extra code.

## Checks and tests

```bash
npm run lint        # code style and common mistakes (ESLint)
npm run typecheck   # TypeScript
npm run test:e2e    # builds the app, then runs the end-to-end tests
npm run check       # all three
```

The end-to-end tests are in `tests/e2e/`. They start their own copy of the app on port 3100 with an empty database in a temporary folder, so `data/alps.db` and a running pilot are never touched. They use the Chrome installed on your computer.

| File | What it covers |
|---|---|
| `student-flow.spec.ts` | One student taking the whole test on a phone-sized screen, including reloads, lost connection and a failed submit, then what ended up in the database |
| `api.spec.ts` | The API contract: scoring, repeat submits, rejected submissions, and that the answer key never reaches the browser |
| `admin.spec.ts` | Admin login, statistics, and both CSV files value by value |
| `logging.spec.ts` | The access and error logs |
| `saving.spec.ts` | The warning shown when the browser cannot save |

The same checks run on GitHub for every pull request and every push to `main` (`.github/workflows/ci.yml`, at the top of the repository).

## Deploy to Vercel (later)

The full step-by-step guide, including where each value is filled in, is in [docs/deployment.md](docs/deployment.md). In short:


Vercel cannot keep a SQLite file, so production uses **Turso** (hosted SQLite, free tier):
1. Create a Turso database. Copy its URL (`libsql://…`) and an auth token.
2. Push this folder to GitHub and import it in Vercel. Next.js is detected automatically.
3. In Vercel, go to Settings → Environment Variables and set `ADMIN_PASSWORD`, `DATABASE_URL` and `DATABASE_AUTH_TOKEN`.
4. Deploy. The table is created automatically on the first request.

## Project layout

| Path | What |
|---|---|
| `content/item-bank.json` | The questions and answer key (generated) |
| `src/app/` | Pages (`/`, `/admin`) and API routes (`api/`) |
| `src/contracts/` | The API contract and data shapes, shared by server and browser |
| `src/server/` | Server-only code: settings (`env.ts`), database, item bank, scoring, CSV export, logging (`logger.ts`), `services/` |
| `src/features/assessment/` | The test the student takes: one file per step |
| `src/features/admin/` | The admin page |
| `src/lib/api-client.ts` | `callApi()`, the one way the browser talks to the API |
| `src/config.ts` | Wording: demographic options, scales, construct descriptions |
| `scripts/convert_items.py` | Converts the spreadsheets into the item bank |
| `scripts/pilot.mjs` | Starts the pilot server and prints the QR code |
| `tests/e2e/` | End-to-end tests (Playwright) |
| `SETUP.md` | Settings, database and admin page: how to set them up |
| `docs/architecture.md` | Diagrams of how the pieces connect |
| `docs/deployment.md` | Setting up GitHub checks, Vercel and Turso |
| `var/log/` | Access and error logs (not committed) |
| `LOG.md` | Decisions and change log |
