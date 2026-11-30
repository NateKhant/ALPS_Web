// The researcher's admin page: login, statistics and the CSV downloads.
import fs from "node:fs";
import { expect, test } from "@playwright/test";
import { ADMIN_PASSWORD } from "./env";
import { adminHeaders, bank, buildPayload, button, items, parseCsv, partAIds, query, scoresByConstruct, startSession } from "./support";

test.describe.configure({ mode: "serial" });

const known = buildPayload();
let knownId: string; // a completed test with known answers
let unfinishedId: string;

test.beforeAll(async ({ request }) => {
  knownId = await startSession(request);
  known.payload.demographics.major = 'Data, "Science"';
  expect((await request.post("/api/submit", { data: { id: knownId, payload: known.payload } })).status()).toBe(200);
  unfinishedId = await startSession(request);
});

test("the admin endpoints need the password, sent in the header", async ({ request }) => {
  expect((await request.get("/api/admin/stats")).status()).toBe(401);
  expect((await request.get("/api/admin/export?format=wide")).status()).toBe(401);
  expect((await request.get("/api/admin/stats", { headers: { "x-admin-password": "wrong" } })).status()).toBe(401);
  expect((await request.get(`/api/admin/stats?password=${ADMIN_PASSWORD}`)).status()).toBe(401);
  expect((await request.get("/api/admin/stats", { headers: adminHeaders })).status()).toBe(200);
  expect((await request.get("/api/admin/export?format=zip", { headers: adminHeaders })).status()).toBe(400);
});

test("login, statistics, downloads and log out", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.locator("main")).toContainText("Researcher login");

  await page.locator("#pw").fill("wrong-password");
  await button(page, "Log in").click();
  await expect(page.locator("main")).toContainText("Wrong password");
  await expect(page.locator("main")).not.toContainText("Download data");

  await page.locator("#pw").fill(ADMIN_PASSWORD);
  await button(page, "Log in").click();
  await expect(page.locator("main")).toContainText("Download data");

  // The numbers on the page match the database.
  const counts = (await query<{ started: number; completed: number; mean: number }>(
    "SELECT COUNT(*) AS started, COUNT(submitted_at) AS completed, AVG(CASE WHEN submitted_at IS NOT NULL THEN total END) AS mean FROM responses"
  ))[0];
  const stat = (label: string) => page.locator(".stat", { hasText: label }).locator(".stat-value");
  await expect(stat("Started")).toHaveText(String(counts.started));
  await expect(stat("Completed")).toHaveText(String(counts.completed));
  await expect(stat("Not finished")).toHaveText(String(counts.started - counts.completed));
  await expect(stat("Mean total")).toHaveText(`${Number(counts.mean).toFixed(1)} / ${items.length}`);

  // Still logged in after a reload of the same tab.
  await page.reload();
  await expect(page.locator("main")).toContainText("Download data");

  // Both buttons download a named CSV file with the same content as the API.
  for (const format of ["wide", "long"] as const) {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      button(page, format === "wide" ? "Wide CSV" : "Long CSV").click(),
    ]);
    expect(download.suggestedFilename()).toMatch(new RegExp(`^alps_${format}_\\d{4}-\\d{2}-\\d{2}\\.csv$`));
    const file = fs.readFileSync(await download.path());
    expect([...file.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]); // byte-order mark, so Excel reads UTF-8
    const viaApi = await (await page.request.get(`/api/admin/export?format=${format}`, { headers: adminHeaders })).body();
    expect(file.equals(viaApi)).toBe(true);
  }

  await button(page, "Log out").click();
  await expect(page.locator("main")).toContainText("Researcher login");
  await page.reload();
  await expect(page.locator("main")).toContainText("Researcher login");
});

test("wide CSV: one row per completed student, with every value as stored", async ({ request }) => {
  const rows = parseCsv(await (await request.get("/api/admin/export?format=wide", { headers: adminHeaders })).text());
  const completed = (await query<{ n: number }>("SELECT COUNT(submitted_at) AS n FROM responses"))[0].n;
  expect(rows).toHaveLength(completed);
  expect(rows.some((r) => r.id === unfinishedId)).toBe(false);

  const r = rows.find((x) => x.id === knownId)!;
  expect(r).toMatchObject({ age: "20", gender: "female", university: "API University", major: 'Data, "Science"', ai_course: "1", ai_frequency: "5" });
  partAIds.forEach((id, i) => expect(r[id], id).toBe(String((i % 5) + 1)));
  items.forEach((item, i) => {
    const e = known.expected[item.id];
    expect(r[`${item.id}_resp`], item.id).toBe(e.response === "D" ? "IDK" : e.response);
    expect(r[`${item.id}_score`], item.id).toBe(String(e.correct));
    expect(r[`${item.id}_conf`], item.id).toBe(String(e.confidence));
    expect(r[`${item.id}_pos`], item.id).toBe(String(i + 1));
    expect(r[`${item.id}_opt_order`], item.id).toBe("ABC");
  });
  const byConstruct = scoresByConstruct(known.expected);
  for (const c of bank.partB.constructs) expect(r[`score_${c.code}`], c.code).toBe(String(byConstruct[c.code].score));
  expect(r.score_total).toBe(String(known.total));
  expect(r.item_bank_version).toBe(bank.version);
});

test("long CSV: one row per student and item", async ({ request }) => {
  const rows = parseCsv(await (await request.get("/api/admin/export?format=long", { headers: adminHeaders })).text());
  const mine = rows.filter((r) => r.id === knownId);
  expect(mine).toHaveLength(items.length);
  for (const r of mine) {
    const e = known.expected[r.item];
    const item = items.find((i) => i.id === r.item)!;
    expect(r, r.item).toMatchObject({
      construct: item.construct,
      resp: e.response === "D" ? "IDK" : e.response,
      score: String(e.correct),
      idk: e.response === "D" ? "1" : "0",
      conf: String(e.confidence),
    });
  }
});
