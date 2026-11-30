# Setting up ALPS

How to get the app running, where the database address goes, and how the admin page works.
For putting the site online, see [docs/deployment.md](docs/deployment.md).

## 1. What you need

- **Node.js 20.9 or newer** (`node -v` to check)
- **Python 3**, only if you will change the questions
- A copy of this repository

## 2. Install and run on your computer

```bash
cd ALPS_Web
npm install
cp .env.example .env
```

Open `.env`, set `ADMIN_PASSWORD` (see section 3), then:

```bash
npm run pilot
```

The terminal prints the address for this computer, the address and a QR code for phones on the same Wi-Fi, and the admin address.

## 3. The settings

All settings live in one file, `ALPS_Web/.env`. It is never committed to git. `.env.example` is the template.

| Setting | What it is | Needed? | Example |
|---|---|---|---|
| `ADMIN_PASSWORD` | Password for the `/admin` page | Yes | a long random string |
| `DATABASE_URL` | Where the database is | No, defaults to a local file | `file:./data/alps.db` or `libsql://…turso.io` |
| `DATABASE_AUTH_TOKEN` | Key for a hosted database | Only with Turso | a long token from Turso |
| `LOG_DIR` | Folder for the log files | No, defaults to `./var/log` | `./var/log` |
| `PORT` | Port for `npm run pilot` | No, defaults to `3000` | `3000` |

Rules that apply to all of them:

- No quotes and no spaces around the `=`.
- The app reads `.env` only when it starts. **Restart it after any change.**
- On Vercel the same names are entered under Settings → Environment Variables instead of a file, and take effect on the next deployment.

## 4. The database

The app uses SQLite. You choose where it lives with `DATABASE_URL`. You never create tables yourself: the app creates its one table, `responses`, on the first request.

### Option A: a file on your computer (the default)

```bash
DATABASE_URL=file:./data/alps.db
DATABASE_AUTH_TOKEN=
```

- Nothing to install or sign up for.
- The data is the file `data/alps.db`. Copy that file to back it up.
- Right for a pilot run from your laptop. It does not work on Vercel, which cannot keep files.

### Option B: Turso (hosted SQLite)

Needed for the online site, and usable from your computer too.

1. Sign up at turso.tech.
2. Create a database. In the dashboard: **Create Database**, give it a name such as `alps-production`, and pick the region closest to the students.
3. Copy its **URL**. It looks like `libsql://alps-production-yourname.turso.io`.
4. Create a **token** for it: open the database → **Create Token**, with read and write access. Copy it straight away; it is shown once.
5. Put both in the settings:

```bash
DATABASE_URL=libsql://alps-production-yourname.turso.io
DATABASE_AUTH_TOKEN=eyJhbGciOi...
```

The same three steps with Turso's command-line tool, if you prefer it:

```bash
turso db create alps-production
turso db show alps-production --url
turso db tokens create alps-production
```

Create **two** databases, one for the real site and one for testing (`alps-preview`). Use the testing one on your computer and for Vercel's preview sites, so trial runs never land among real student data.

### Which database goes where

| Place | `DATABASE_URL` |
|---|---|
| Your computer, pilot on Wi-Fi | `file:./data/alps.db` |
| Your computer, trying out Turso | the **preview** Turso address |
| Vercel, Preview environment | the **preview** Turso address |
| Vercel, Production environment | the **production** Turso address |

## 5. The admin page

`/admin` is where the researcher sees how many students took the test and downloads the data. It is reachable by anyone who knows the address, so the password is the only protection for the collected data.

### Set the password

```bash
ADMIN_PASSWORD=a-long-random-string
```

- There is one shared password and no usernames.
- If the setting is empty, every login is refused. A missing password locks the page; it never leaves it open.
- Use a long random password for the online site. Wrong attempts are written to the error log, but nothing blocks repeated guessing.
- To generate one: `openssl rand -base64 24`

### Use it

1. Open the site's address with `/admin` on the end.
2. Enter the password.
3. The page shows: started, completed, not finished, median time, mean total, last submission.
4. **Wide CSV** downloads one row per student. **Long CSV** downloads one row per student and item.
5. **Log out** when done. Closing the tab also logs you out.

### Change or recover the password

- **Change it:** edit `ADMIN_PASSWORD` (in `.env`, or in Vercel's settings), then restart or redeploy. The old password stops working at once.
- **Forgotten:** it cannot be recovered, only replaced. Set a new one the same way. No data is lost.
- **Different passwords** for your computer, the preview sites and the real site are a good idea: a leaked test password then opens nothing real.

## 6. Check that it works

1. Open the site and press **Start**. The "About you" form appearing means the database is connected.
2. Open `/admin` and log in. "Started" should have gone up by one.
3. To check everything automatically: `npm run check` (lint, type-check, build and the end-to-end tests). The tests use their own temporary database, never the one in `.env`.

## 7. When something is wrong

| What you see | Likely cause | What to do |
|---|---|---|
| Start shows "Could not reach the test server" | `DATABASE_URL` or `DATABASE_AUTH_TOKEN` is wrong | Check both values, restart. The real reason is in `var/log/error.log` |
| Admin says "Wrong password" for the right one | Empty `ADMIN_PASSWORD`, a typo, quotes, or a trailing space | Fix the line in `.env`, restart |
| A change to `.env` does nothing | The app was not restarted | Stop it with Ctrl+C and start it again |
| Works on your computer, not on Vercel | Values missing in Vercel, or Root Directory is not `ALPS_Web` | See [docs/deployment.md](docs/deployment.md) |
| Phones cannot open the pilot address | Different Wi-Fi, or the network blocks device-to-device traffic | Use a phone hotspot for the laptop and the students |

To watch errors as they happen during a session:

```bash
tail -f var/log/error.log
```

## Keep secret, never commit

- `.env`
- The admin password and the Turso token, anywhere: chat messages, screenshots, issue comments
- `data/alps.db` and anything downloaded from `/admin`, since they hold students' responses

If a password or token is ever exposed, replace it: set a new `ADMIN_PASSWORD`, or create a new Turso token and delete the old one.
