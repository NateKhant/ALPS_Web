// The access and error logs (src/server/logger.ts).
import { expect, test } from "@playwright/test";
import { ADMIN_PASSWORD, BROKEN_BASE, BROKEN_LOG_DIR } from "./env";
import { adminHeaders, buildPayload, button, copy, items, readLog, savedSession, startSession } from "./support";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

test("requests are written to access.log, refusals to error.log, and nothing private is logged", async ({ request }) => {
  const id = await startSession(request);
  const { payload } = buildPayload();
  payload.demographics.university = "Private University Name";

  const bad = copy(payload) as unknown as { partB: Record<string, unknown> };
  delete bad.partB[items[0].id];
  await request.post("/api/submit", { data: { id, payload: bad } });
  await request.post("/api/submit", { data: { id, payload } });
  await request.get("/api/admin/stats", { headers: { "x-admin-password": "a-wrong-guess" } });
  await request.get("/api/admin/stats", { headers: adminHeaders });

  await expect.poll(() => readLog("access.log")).toMatch(new RegExp(`GET /api/admin/stats 200 \\d+ms`));
  const access = readLog("access.log");
  const errors = readLog("error.log");

  for (const line of access.trim().split("\n")) {
    expect(line).toMatch(/^\d{4}-\d\d-\d\dT[\d:.]+Z (GET|POST) \/api\/\S+ \d{3} \d+ms/);
  }
  expect(access).toMatch(new RegExp(`POST /api/start 200 \\d+ms session=${id}`));
  expect(access).toMatch(new RegExp(`POST /api/submit 400 \\d+ms session=${id}`));
  expect(access).toMatch(new RegExp(`POST /api/submit 200 \\d+ms session=${id}`));
  expect(access).toMatch(/GET \/api\/admin\/stats 401/);

  expect(errors).toMatch(new RegExp(`WARN POST /api/submit 400 session=${id} - Part B item ${items[0].id} not answered`));
  expect(errors).toMatch(/WARN GET \/api\/admin\/stats 401 - Wrong or missing password/);

  for (const log of [access, errors]) {
    expect(log).not.toContain(ADMIN_PASSWORD);
    expect(log).not.toContain("a-wrong-guess");
    expect(log).not.toContain("Private University Name");
    expect(log).not.toContain("optionOrder"); // no answer data
    expect(log.replace(/ua=.*? - /g, "")).not.toMatch(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/); // no IP addresses
  }
});

test("an error in a student's browser is reported to error.log with its session", async ({ page }) => {
  await page.goto("/");
  await button(page, "Start", true).click();
  await expect(page.locator("#age")).toBeVisible();
  const { sessionId } = (await savedSession(page))!;

  await page.evaluate(() => {
    const error = new Error("e2e browser crash");
    window.dispatchEvent(new ErrorEvent("error", { error, message: error.message }));
  });

  const line = new RegExp(`CLIENT page=/ session=${escape(sessionId)} ua=.* - e2e browser crash\\n    `);
  await expect.poll(() => readLog("error.log")).toMatch(line);
});

test("when the server fails, the student sees a plain message and the cause is in error.log", async ({ request }) => {
  const response = await request.post(`${BROKEN_BASE}/api/start`, { data: {} });
  expect(response.status()).toBe(500);
  expect(await response.json()).toEqual({ error: "Something went wrong on the server" });

  await expect.poll(() => readLog("error.log", BROKEN_LOG_DIR)).toMatch(/ERROR POST \/api\/start - .+\n {4}at /);
  expect(readLog("access.log", BROKEN_LOG_DIR)).toMatch(/POST \/api\/start 500/);
});
