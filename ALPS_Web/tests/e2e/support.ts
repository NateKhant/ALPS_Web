// Helpers shared by the end-to-end tests.
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";
import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { ADMIN_PASSWORD, DB_FILE, LOG_DIR } from "./env";

type Bank = {
  version: string;
  partA: { stem: string; items: { id: string; subscale: string; text: string }[] };
  partB: {
    constructs: { code: string; name: string }[];
    items: { id: string; construct: string; stem: string; options: { key: string; text: string }[]; answer: string }[];
  };
};

/** The item bank, read straight from the file the app uses (the tests are started from the app folder). */
export const bank: Bank = JSON.parse(fs.readFileSync(path.resolve("content/item-bank.json"), "utf8"));
export const items = bank.partB.items;
export const itemById = Object.fromEntries(items.map((i) => [i.id, i]));
export const partAIds = bank.partA.items.map((i) => i.id);
export const adminHeaders = { "x-admin-password": ADMIN_PASSWORD };

// ── Database and log files ────────────────────────────────────────────────────

/** Reads from the test database directly, to check what the app really stored. */
export async function query<T = Record<string, unknown>>(sql: string, args: (string | number)[] = []): Promise<T[]> {
  if (!fs.existsSync(DB_FILE)) return [];
  const client = createClient({ url: `file:${DB_FILE}` });
  try {
    return (await client.execute({ sql, args })).rows as unknown as T[];
  } finally {
    client.close();
  }
}

export type Row = {
  id: string;
  started_at: string;
  submitted_at: string | null;
  payload: string | null;
  scores: string | null;
  total: number | null;
  item_bank_version: string | null;
};

export async function row(id: string): Promise<Row> {
  const rows = await query<Row>("SELECT * FROM responses WHERE id = ?", [id]);
  expect(rows, `row for session ${id}`).toHaveLength(1);
  return rows[0];
}

export function readLog(file: "access.log" | "error.log", dir = LOG_DIR) {
  const full = path.join(dir, file);
  return fs.existsSync(full) ? fs.readFileSync(full, "utf8") : "";
}

/** Parses a CSV file into one object per row, keyed by the header. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let line: string[] = [], cell = "", quoted = false;
  const t = text.replace(/^﻿/, "");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) {
      if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { line.push(cell); cell = ""; }
    else if (c === "\n") { line.push(cell); rows.push(line); line = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

// ── Submissions built by hand (API tests) ─────────────────────────────────────

export type Answer = { response: "A" | "B" | "C" | "D"; confidence: 0 | 1 };

/** A rule for answering every item: by position, right + confident, wrong + confident, IDK, right + not confident. */
export function plannedAnswer(id: string, position: number, optionOrder = "ABC"): Answer & { correct: 0 | 1 } {
  const right = itemById[id].answer as Answer["response"];
  const mode = position % 4;
  if (mode === 2) return { response: "D", confidence: 0, correct: 0 };
  if (mode === 1) return { response: [...optionOrder].find((k) => k !== right) as Answer["response"], confidence: 1, correct: 0 };
  return { response: right, confidence: mode === 3 ? 0 : 1, correct: 1 };
}

export function buildPayload() {
  const expected: Record<string, ReturnType<typeof plannedAnswer>> = {};
  const partB: Record<string, unknown> = {};
  items.forEach((item, i) => {
    const a = plannedAnswer(item.id, i + 1);
    expected[item.id] = a;
    partB[item.id] = {
      response: a.response, confidence: a.confidence, firstResponse: a.response,
      changes: 0, visits: 1, timeMs: 1500, flagged: false, position: i + 1, optionOrder: "ABC",
    };
  });
  const payload = {
    demographics: { age: 20, gender: "female", university: "API University", major: "Testing", aiCourse: true, aiFrequency: 5 },
    partA: Object.fromEntries(partAIds.map((id, i) => [id, (i % 5) + 1])),
    partAOrder: partAIds,
    partB,
    timing: { clientStartedAt: new Date().toISOString(), infoMs: 1000, partAMs: 2000, partBMs: 60000, totalMs: 63000, hiddenMs: 0, tabLeaves: 0 },
    device: { screenW: 390, screenH: 844, touch: true },
  };
  return { payload, expected, total: totalOf(expected) };
}

export const totalOf = (expected: Record<string, { correct: number }>) => Object.values(expected).reduce((sum, e) => sum + e.correct, 0);

export function scoresByConstruct(expected: Record<string, { correct: number }>) {
  const scores: Record<string, { score: number; max: number }> = {};
  for (const item of items) {
    const c = (scores[item.construct] ??= { score: 0, max: 0 });
    c.max += 1;
    c.score += expected[item.id].correct;
  }
  return scores;
}

export async function startSession(request: APIRequestContext): Promise<string> {
  const response = await request.post("/api/start", { data: {} });
  expect(response.status()).toBe(200);
  return (await response.json()).id;
}

/** A deep copy that a test can break on purpose. */
export const copy = <T>(value: T): T => structuredClone(value);

// ── Driving the pages (browser tests) ─────────────────────────────────────────

export type SavedSession = {
  step: string;
  sessionId: string;
  demographics: Record<string, unknown>;
  partA: Record<string, number>;
  partAOrder: string[];
  partB: Record<string, { response?: string; confidence?: number | null; flagged?: boolean }>;
  partBOrder: string[];
  optionOrders: Record<string, string[]>;
  current: number;
  timing: { clientStartedAt: number };
};

export const STORAGE_KEY = "alps-session-v1";

/** What the browser has saved for this student. */
export function savedSession(page: Page): Promise<SavedSession | null> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), STORAGE_KEY);
}

export const button = (page: Page, name: string, exact = false) => page.getByRole("button", { name, exact });

/** Text the student can actually see (the page source also carries the questions as data). */
export const visibleText = async (page: Page) => (await page.locator("main").textContent()) ?? "";

export async function fillAboutYou(page: Page, major = "Testing") {
  await page.locator("#age").fill("21");
  await page.locator('input[name="gender"]').nth(2).check({ force: true });
  await page.locator("#university").fill("Test University");
  await page.locator("#major").fill(major);
  await page.locator('input[name="aiCourse"]').nth(1).check({ force: true });
  await page.locator('input[name="aiFrequency"]').nth(3).check({ force: true });
}

/** Waits until question number `q` is on screen and saved, then returns its item id and option order. */
export async function currentQuestion(page: Page, q: number) {
  await expect(page.locator(".q-count")).toContainText(`Question ${q}`);
  await expect.poll(async () => (await savedSession(page))?.current).toBe(q - 1);
  const session = (await savedSession(page))!;
  const id = session.partBOrder[q - 1];
  return { id, order: session.optionOrders[id] };
}

/** Answers question `q` following plannedAnswer(), and returns what the server should end up storing. */
export async function answerQuestion(page: Page, q: number) {
  const { id, order } = await currentQuestion(page, q);
  const planned = plannedAnswer(id, q, order.join(""));
  const options = page.locator(".options .option");
  if (planned.response === "D") {
    await options.nth(3).click();
  } else {
    await options.nth(order.indexOf(planned.response)).click();
    await page.locator(".confidence .choice").nth(planned.confidence === 1 ? 0 : 1).click();
  }
  return { id, expected: { ...planned, position: q, optionOrder: order.join("") } };
}
