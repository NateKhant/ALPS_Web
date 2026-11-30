// Database access.
// - Pilot (your computer): a local SQLite file at data/alps.db.
// - Vercel: a hosted libSQL/SQLite database (Turso), set via TURSO_DATABASE_URL + TURSO_AUTH_TOKEN.
//   Vercel's filesystem is not persistent, so a local file cannot be used there.
import { createClient } from "@libsql/client";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";

let client;
let ready;

function getClient() {
  if (client) return client;
  const remoteUrl = process.env.TURSO_DATABASE_URL;
  if (remoteUrl) {
    client = createClient({ url: remoteUrl, authToken: process.env.TURSO_AUTH_TOKEN });
  } else {
    if (process.env.VERCEL) {
      throw new Error("TURSO_DATABASE_URL is not set. Vercel needs a hosted database (see README).");
    }
    const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
    fs.mkdirSync(dir, { recursive: true });
    client = createClient({ url: "file:" + path.join(dir, "alps.db") });
  }
  return client;
}

export async function db() {
  const c = getClient();
  if (!ready) {
    ready = c.execute(`
      CREATE TABLE IF NOT EXISTS responses (
        id            TEXT PRIMARY KEY,
        started_at    TEXT NOT NULL,   -- server time (UTC ISO) when Start was pressed
        submitted_at  TEXT,            -- server time when the test was submitted (NULL = not finished)
        user_agent    TEXT,
        payload       TEXT,            -- full JSON submission from the browser
        scores        TEXT,            -- JSON construct scores computed on the server
        total         INTEGER
      )`);
  }
  await ready;
  return c;
}
