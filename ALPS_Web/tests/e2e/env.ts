// Settings for the end-to-end tests. The tests run against their own copy of the app,
// with an empty database and log folder in a temporary directory, so real data is never touched.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Created once by the test runner; the worker processes inherit it through the environment.
export const DIR = (process.env.ALPS_E2E_DIR ??= fs.mkdtempSync(path.join(os.tmpdir(), "alps-e2e-")));

export const PORT = 3100;
export const BASE = `http://localhost:${PORT}`;
export const ADMIN_PASSWORD = "e2e-admin-password";
export const DB_FILE = path.join(DIR, "test.db");
export const LOG_DIR = path.join(DIR, "logs");

// A second copy of the app whose database cannot be opened, to test what happens when the server fails.
export const BROKEN_PORT = 3101;
export const BROKEN_BASE = `http://localhost:${BROKEN_PORT}`;
export const BROKEN_LOG_DIR = path.join(DIR, "logs-broken");
const notAFolder = path.join(DIR, "not-a-folder");
if (!fs.existsSync(notAFolder)) fs.writeFileSync(notAFolder, "");
export const BROKEN_DB_URL = `file:${path.join(notAFolder, "test.db")}`;
