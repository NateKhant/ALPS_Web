// Database access (libSQL / SQLite). The location comes from DATABASE_URL:
//   - local pilot: a file, file:./data/alps.db
//   - Vercel: a hosted database (Turso). Vercel's filesystem does not keep files.
import "server-only";
import fs from "node:fs";
import path from "node:path";
import { createClient, type Client } from "@libsql/client";
import { env } from "./env";

let client: Client | undefined;
let ready: Promise<void> | undefined;

function getClient() {
  if (client) return client;
  const { DATABASE_URL: url, DATABASE_AUTH_TOKEN: authToken } = env();
  if (url.startsWith("file:")) {
    if (process.env.VERCEL) {
      throw new Error("DATABASE_URL points to a local file. Vercel needs a hosted database (see README).");
    }
    fs.mkdirSync(path.dirname(path.resolve(url.slice("file:".length))), { recursive: true });
  }
  client = createClient({ url, authToken });
  return client;
}

async function migrate(c: Client) {
  await c.execute(`
    CREATE TABLE IF NOT EXISTS responses (
      id                TEXT PRIMARY KEY,
      started_at        TEXT NOT NULL,   -- server time (UTC ISO) when Start was pressed
      submitted_at      TEXT,            -- server time when the test was submitted (NULL = not finished)
      user_agent        TEXT,
      payload           TEXT,            -- full JSON submission from the browser
      scores            TEXT,            -- JSON construct scores computed on the server
      total             INTEGER,
      item_bank_version TEXT             -- which version of the items this student saw
    )`);
  // Databases created before item_bank_version existed.
  const columns = (await c.execute("PRAGMA table_info(responses)")).rows.map((r) => r.name);
  if (!columns.includes("item_bank_version")) {
    await c.execute("ALTER TABLE responses ADD COLUMN item_bank_version TEXT");
  }
}

export async function db() {
  const c = getClient();
  ready ??= migrate(c);
  await ready;
  return c;
}
