# Putting ALPS online: GitHub, Vercel and Turso

| Service | Its one job |
|---|---|
| **GitHub** | Holds the code, and runs the checks |
| **Vercel** | Runs the website on the internet |
| **Turso** | Holds the database (students' answers) |

Vercel can run the app but cannot keep a database file, which is why the data lives in Turso.

```mermaid
flowchart LR
    DEV["You push a branch<br/>and open a pull request"] --> GH["GitHub"]
    GH --> CHECKS["GitHub Actions<br/>lint, types, build, tests"]
    GH --> PREVIEW["Vercel preview site<br/>(a private link)"]
    CHECKS -->|pass| MERGE["Merge into main"]
    MERGE --> PROD["Vercel updates<br/>the real site"]
    PREVIEW -.-> DBP[("Turso<br/>alps-preview")]
    PROD -.-> DBR[("Turso<br/>alps-production")]
```

Nobody deploys by hand: merging into `main` is the deploy.

## Where every value goes

There are three settings. Nothing secret is ever written into the code or committed.

| Setting | What it is | On your computer | On Vercel |
|---|---|---|---|
| `ADMIN_PASSWORD` | Password for `/admin` | `.env` | Environment Variables |
| `DATABASE_URL` | Where the database is | `.env`: `file:./data/alps.db` | Environment Variables: the Turso address, `libsql://…` |
| `DATABASE_AUTH_TOKEN` | Key for the Turso database | leave empty | Environment Variables: the Turso token |

- **GitHub needs no values.** The checks run with their own throwaway password and an empty test database, so there are no GitHub secrets to set.
- `LOG_DIR` and `PORT` are only for your computer. Leave them out on Vercel.

## One-time setup

### 1. Turso: create two databases

One for the real site, one for preview sites, so test submissions never mix with real student data.

1. Sign up at turso.tech and install its command-line tool, or use the web dashboard.
2. Create two databases, for example `alps-production` and `alps-preview`. Pick the region closest to the students.
3. For **each** database, note two things:
   - its URL, which looks like `libsql://alps-production-yourname.turso.io`
   - an auth token (in the dashboard: the database → "Create token"; read and write access)

You do not create any tables. The app creates its table on the first request.

### 2. Vercel: connect the repository

1. Sign up at vercel.com with the GitHub account that owns the repository.
2. "Add New… → Project", and import the `ALPS_Web` repository.
3. **Root Directory: set it to `ALPS_Web`.** The app is in that subfolder, not at the top of the repository. This is the setting most likely to be missed.
4. Framework: Next.js (detected automatically). Leave the build settings alone.

### 3. Vercel: fill in the values

Project → Settings → Environment Variables. Add each of the three settings twice, once per environment:

| Name | Environment: **Production** | Environment: **Preview** |
|---|---|---|
| `ADMIN_PASSWORD` | a strong password | a different password |
| `DATABASE_URL` | URL of `alps-production` | URL of `alps-preview` |
| `DATABASE_AUTH_TOKEN` | token of `alps-production` | token of `alps-preview` |

Then redeploy once (Deployments → the latest one → Redeploy) so the values take effect.

### 4. GitHub: protect `main`

Repository → Settings → Branches → add a rule for `main`:

- Require a pull request before merging.
- Require status checks to pass, and select **Lint, types, build, tests**.

Without this rule, a push straight to `main` goes online even when the checks fail.

## After setup: check that it works

1. Open the Vercel address and take the test once on a phone.
2. Open `/admin`, log in with the production password, and confirm the response is counted.
3. Download both CSV files.
4. Delete that test row before real data collection, or note its id so it can be excluded.

## Day to day

| You want to | Do this |
|---|---|
| Change code or wording | Branch → pull request → wait for the checks → look at the preview link → merge |
| Change the questions | Edit the spreadsheets, run `npm run items`, commit `content/item-bank.json`, then the same as above |
| See why something failed online | Vercel → the project → Logs. The lines are the same as in `access.log` and `error.log` |
| Run the checks before pushing | `npm run check` |
| Back up the data | Download both CSV files from `/admin`, or use Turso's own export |

## Things to know

- **Logs on Vercel** are not files. The same lines go to Vercel's log viewer, which keeps them for a limited time.
- **Preview sites are reachable by anyone who has the link.** They use the preview database and the preview password, never the real ones.
- **Changing a value** in Vercel only applies to the next deployment.
- **Where the data is stored** (Turso's region, Vercel's region) may matter for the study's ethics approval. Confirm it with the researcher before collecting real data.
- **Free plans have limits** on usage, and Vercel's free plan is for non-commercial use. Check both providers' current terms.
