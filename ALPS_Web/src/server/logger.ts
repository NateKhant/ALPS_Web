// Log files for finding out what happened when something goes wrong.
//
//   <LOG_DIR>/access.log   one line per API request: time, method, path, status, duration, session
//   <LOG_DIR>/error.log    every failed request (4xx and 5xx), server crashes and errors reported by browsers
//
// LOG_DIR defaults to ./var/log. Where files cannot be written (for example on Vercel), lines go to
// the console instead, which the host collects.
//
// Never logged: the admin password, students' answers, IP addresses.
import fs from "node:fs";
import path from "node:path";

type Fields = Record<string, string | number | null | undefined>;

let dir: string | null | undefined; // undefined = not set up yet, null = files unavailable

function logDir() {
  if (dir !== undefined) return dir;
  const wanted = path.resolve(/*turbopackIgnore: true*/ process.env.LOG_DIR?.trim() || "./var/log");
  try {
    fs.mkdirSync(wanted, { recursive: true });
    fs.accessSync(wanted, fs.constants.W_OK);
    dir = wanted;
  } catch {
    dir = null;
    console.warn(`Log files are off: cannot write to ${wanted}. Logging to the console instead.`);
  }
  return dir;
}

function write(file: "access.log" | "error.log", line: string) {
  const target = logDir();
  if (!target) return void (file === "error.log" ? console.error(line) : console.log(line));
  // The folder is chosen at run time (LOG_DIR), so the bundler must not try to trace it.
  fs.appendFile(path.join(/*turbopackIgnore: true*/ target, file), line + "\n", (err) => {
    if (err) console.error(`Could not write to ${file}:`, err.message, "|", line);
  });
}

/** One line: no line breaks, so each entry stays on its own line. */
function clean(text: unknown, max = 500) {
  return String(text ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function format(fields: Fields) {
  return Object.entries(fields)
    .filter(([, v]) => v != null && v !== "")
    .map(([k, v]) => `${k}=${clean(v, 200)}`)
    .join(" ");
}

const now = () => new Date().toISOString();

export function logAccess(method: string, pathname: string, status: number, ms: number, fields: Fields = {}) {
  write("access.log", [now(), method, pathname, status, `${Math.round(ms)}ms`, format(fields)].filter((x) => x !== "").join(" "));
}

/** A request the server refused (4xx): wrong password, invalid input, unknown session. */
export function logRejected(method: string, pathname: string, status: number, message: string, fields: Fields = {}) {
  write("error.log", [now(), "WARN", method, pathname, status, format(fields), "-", clean(message)].filter((x) => x !== "").join(" "));
}

/** Something broke on the server (5xx). Includes the stack trace on the following lines. */
export function logError(where: string, error: unknown, fields: Fields = {}) {
  const e = error instanceof Error ? error : new Error(String(error));
  const stack = (e.stack ?? "").split("\n").slice(1, 9).map((l) => "    " + l.trim()).join("\n");
  write("error.log", [now(), "ERROR", where, format(fields), "-", clean(e.message)].filter((x) => x !== "").join(" ") + (stack ? "\n" + stack : ""));
  console.error(`${where} failed:`, e);
}

/** An error that happened in a student's or researcher's browser. */
export function logClientError(message: string, fields: Fields = {}, stack?: string | null) {
  const trace = stack ? "\n" + stack.split("\n").slice(0, 8).map((l) => "    " + clean(l, 300)).join("\n") : "";
  write("error.log", [now(), "CLIENT", format(fields), "-", clean(message)].filter((x) => x !== "").join(" ") + trace);
}
