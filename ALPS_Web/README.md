# ALPS: AI Literacy for Students: website

React (Vite) frontend + small Node API + SQLite (libSQL).
Runs on your computer for the pilot and deploys to Vercel later without code changes.

## Run the pilot on your computer

First time only:

```bash
cd "Research/ALPS_Web"
npm install
```

Each pilot session:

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

## Download the data

Open `/admin`, enter the password, then:
- **Wide CSV**: one row per student. Contains demographics, Part A, and for every Part B item:
  - response, score, confidence
  - position in the test and option order
  - first answer, number of changes, number of visits, time spent, flag
  - construct scores, total time, and number of tab switches
- **Long CSV**: one row per student × item, for IRT and multilevel models.

Coding:
- `resp` is the **original** option letter from the item bank. Options are shuffled on screen, and `opt_order` shows the order they appeared in.
- `conf`: 1 = confident, 0 = not confident. It is 0 when the answer is IDK.

## Update the items

Edit the spreadsheets in `Research/Item Draft/`, then:

```bash
npm run items     # regenerates src/data/items.js (no answers) and server/key.js (answer key)
```

The answer key is kept on the server only and never sent to the browser.

## Deploy to Vercel (later)

Vercel cannot keep a SQLite file, so production uses **Turso** (hosted SQLite, free tier):
1. Create a Turso database. Copy its URL (`libsql://…`) and an auth token.
2. Push this folder to GitHub and import it in Vercel. The settings in `vercel.json` are detected automatically.
3. In Vercel, go to Settings → Environment Variables and set `ADMIN_PASSWORD`, `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.
4. Deploy. The table is created automatically on the first request.

## Project layout

| Path | What |
|---|---|
| `src/` | React app (pages: Home, Info, PartA, PartBIntro, PartB, Results, Admin) |
| `src/config.js` | Wording: demographic options, scales, construct descriptions |
| `src/data/items.js` | Generated items without the answer key |
| `server/` | Shared API logic: database, scoring, CSV export, answer key |
| `api/` | Vercel serverless wrappers around `server/handlers.js` |
| `local-server.js` | Pilot server (same API plus the built site, reachable on the LAN) |
| `scripts/convert_items.py` | Converts the spreadsheets into item files |
| `LOG.md` | Decisions and change log |
