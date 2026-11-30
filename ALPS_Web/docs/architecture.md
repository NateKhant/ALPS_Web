# ALPS: how the pieces connect

Two things flow through the app:

- **The test**: the questions and the answer key. It lives in a file, `content/item-bank.json`.
- **The data**: what each student did. It lives in the database, `data/alps.db`.

## Overview

```mermaid
flowchart TD
    subgraph SOURCE["The test (questions + answer key)"]
        XLSX["Item Draft/*.xlsx<br/>edited by the researcher"]
        BANK["content/item-bank.json<br/>questions + correct options"]
        XLSX -->|npm run items| BANK
    end

    subgraph SERVER["Server (src/server/)"]
        ITEMS["item-bank.ts<br/>loads the item bank"]
        SCORING["scoring.ts<br/>compares answers with the key"]
        SERVICES["services/<br/>sessions.ts, admin.ts"]
        HTTP["http.ts route()<br/>checks password,<br/>validates input and output"]
        DBTS["db.ts"]
        ENV["env.ts<br/>reads .env"]
    end

    subgraph STORE["The data (what students did)"]
        DB[("data/alps.db<br/>table: responses<br/>one row per student")]
    end

    CONTRACT{{"src/contracts/endpoints.ts<br/>one description per endpoint,<br/>used by both sides"}}

    subgraph BROWSER["Browser"]
        CLIENT["callApi()<br/>src/lib/api-client.ts"]
        TEST["Student test<br/>src/features/assessment/"]
        ADMIN["Admin page<br/>src/features/admin/"]
    end

    BANK -->|read by the server only| ITEMS
    ITEMS -->|questions, answers removed| TEST
    ITEMS --> SCORING
    SCORING --> SERVICES
    HTTP --> SERVICES
    SERVICES --> DBTS
    DBTS --> DB
    ENV -.->|ADMIN_PASSWORD| HTTP
    ENV -.->|DATABASE_URL| DBTS

    TEST --> CLIENT
    ADMIN --> CLIENT
    CLIENT <-->|HTTP requests| HTTP
    CONTRACT -.-> CLIENT
    CONTRACT -.-> HTTP
```

## One student's journey

```mermaid
sequenceDiagram
    actor Student
    participant Browser
    participant Server
    participant Bank as item-bank.json
    participant DB as alps.db

    Student->>Browser: opens the site
    Browser->>Server: load page
    Server->>Bank: read questions
    Server-->>Browser: questions, without the correct options

    Student->>Browser: presses Start
    Browser->>Server: POST /api/start
    Server->>DB: insert empty row
    Server-->>Browser: session id

    Note over Browser: Progress is kept in this browser only,<br/>so a reload can resume

    Student->>Browser: answers Part A and Part B, submits
    Browser->>Server: POST /api/submit (all answers at once)
    Server->>Bank: read answer key
    Server->>Server: score the answers
    Server->>DB: save answers and scores in the student's row
    Server-->>Browser: scores per area
    Browser-->>Student: results page
```

## The researcher downloads the data

```mermaid
sequenceDiagram
    actor Researcher
    participant Admin as Admin page
    participant Server
    participant DB as alps.db

    Researcher->>Admin: enters the admin password
    Admin->>Server: GET /api/admin/stats (password in header)
    Server->>Server: compare with ADMIN_PASSWORD from .env
    Server->>DB: count rows, average scores
    Server-->>Admin: started, completed, averages

    Researcher->>Admin: clicks Wide CSV or Long CSV
    Admin->>Server: GET /api/admin/export
    Server->>DB: read completed rows
    Server-->>Admin: CSV file
```

## Saving in the browser, and bad connections

Every answer, flag and timing update is written to the student's own browser (local storage) as soon as it happens. Nothing is sent to the server until Submit.

The test only needs the network at three moments:

| Moment | What is sent |
|---|---|
| Loading the page | The server sends all the questions at once |
| Pressing Start | One small request for a session id |
| Pressing Submit | All answers, in one request |

What this means in practice:

- Between Start and Submit a student can lose signal completely and keep answering.
- If Submit fails, the student is told the answers were not sent and are still saved on the device. Trying again is safe: the same session cannot be saved twice.
- A reload or accidental close resumes on the same question, in the same browser.
- If the page is reloaded while offline, the page itself does not load. The answers are still saved and the test resumes once the connection is back.
- A status line under the header shows that answers are being saved. If the browser refuses to store anything (private mode, storage blocked or full), it turns into a warning to keep the page open until submitting.
- An unfinished session is discarded when the student returns more than 12 hours after starting.

## Why a schema contract, not an ABC contract

The API contract in `src/contracts/endpoints.ts` is a **schema contract**: each endpoint is described as data (its address, whether it needs the admin password, and a schema for its input and output). It is the same idea as an OpenAPI spec, written as code that both the server and the browser import.

An **ABC (abstract base class) contract** solves a different problem. It says "any class that plays this role must have these methods", and is for swapping implementations behind one interface.

| | Schema contract (used here) | ABC contract (not used) |
|---|---|---|
| Describes | The shape of requests and responses | The methods a class must provide |
| Agreement between | Browser and server | Interchangeable parts of the server |
| Checks real data while running | Yes | No |

A schema is the better fit for an API because it also validates incoming data at runtime. An ABC-style interface becomes useful when a part of the server needs interchangeable versions, such as different scoring rules per test or a different storage layer. Nothing needs that yet: the database driver already switches between a local file and a hosted database through `DATABASE_URL`.

## Logs

`route()` in `src/server/http.ts` writes every API request to `var/log/access.log`, and every failure to `var/log/error.log`. Errors in a student's browser are sent to `POST /api/client-error` and land in the same `error.log`. The README has the line formats.

## The endpoints

| Endpoint | Who calls it | What it does |
|---|---|---|
| `POST /api/start` | Student test | Creates an empty row and returns a session id |
| `POST /api/submit` | Student test | Saves the answers, returns the scores |
| `POST /api/client-error` | Any page | Records a browser error in `error.log` |
| `GET /api/admin/stats` | Admin page | Counts and averages (needs the admin password) |
| `GET /api/admin/export` | Admin page | CSV of completed tests (needs the admin password) |

All five are described in `src/contracts/endpoints.ts`.
