// The API contract (src/contracts/endpoints.ts), checked directly without a browser.
import { expect, test } from "@playwright/test";
import { buildPayload, copy, itemById, items, partAIds, query, row, scoresByConstruct, startSession } from "./support";

test("start then submit: scores are computed on the server and stored", async ({ request }) => {
  const id = await startSession(request);
  const { payload, expected, total } = buildPayload();

  const response = await request.post("/api/submit", { data: { id, payload } });
  expect(response.status()).toBe(200);
  const { scores } = await response.json();
  expect(scores.total).toBe(total);
  expect(scores.max).toBe(items.length);
  const byConstruct = scoresByConstruct(expected);
  for (const c of scores.constructs) expect(c, c.code).toMatchObject(byConstruct[c.code]);

  const stored = await row(id);
  expect(stored.total).toBe(total);
  expect(stored.submitted_at).not.toBeNull();
});

test("submitting the same session again returns the stored scores and cannot overwrite them", async ({ request }) => {
  const id = await startSession(request);
  const { payload, total } = buildPayload();
  await request.post("/api/submit", { data: { id, payload } });

  const again = await request.post("/api/submit", { data: { id, payload } });
  expect((await again.json()).scores.total).toBe(total);

  // A second attempt with every answer correct must not replace the first.
  const allRight = copy(payload) as { partB: Record<string, { response: string; confidence: number }> };
  for (const item of items) allRight.partB[item.id] = { ...allRight.partB[item.id], response: item.answer, confidence: 1 };
  const cheat = await request.post("/api/submit", { data: { id, payload: allRight } });
  expect((await cheat.json()).scores.total).toBe(total);
  expect((await row(id)).total).toBe(total);
});

test("incomplete or invalid submissions are rejected and leave the session unfinished", async ({ request }) => {
  const id = await startSession(request);
  const { payload } = buildPayload();
  type Loose = { demographics: Record<string, unknown>; partA: Record<string, unknown>; partB: Record<string, Record<string, unknown>> };
  const answered = items.find((i, n) => (n + 1) % 4 !== 2)!.id; // an item whose planned answer is not "I don't know"

  const broken: [string, (p: Loose) => void][] = [
    ["a missing Part B item", (p) => delete p.partB[items[0].id]],
    ["a missing Part A item", (p) => delete p.partA[partAIds[0]]],
    ["an answer without a confidence rating", (p) => (p.partB[answered].confidence = null)],
    ["an option letter that does not exist", (p) => (p.partB[answered].response = "E")],
    ["a Part A value outside 1-5", (p) => (p.partA[partAIds[0]] = 6)],
    ["an impossible age", (p) => (p.demographics.age = 150)],
    ["an unknown gender value", (p) => (p.demographics.gender = "other")],
    ["an empty university", (p) => (p.demographics.university = "   ")],
  ];
  for (const [what, breakIt] of broken) {
    const bad = copy(payload) as unknown as Loose;
    breakIt(bad);
    const response = await request.post("/api/submit", { data: { id, payload: bad } });
    expect(response.status(), what).toBe(400);
    expect(typeof (await response.json()).error, what).toBe("string");
  }
  expect((await row(id)).submitted_at).toBeNull();
});

test("unknown sessions and malformed requests are refused", async ({ request }) => {
  const { payload } = buildPayload();
  expect((await request.post("/api/submit", { data: { id: "does-not-exist", payload } })).status()).toBe(404);
  expect((await request.post("/api/submit", { data: { payload } })).status()).toBe(400);
  expect((await request.post("/api/submit", { headers: { "Content-Type": "application/json" }, data: "{not json" })).status()).toBe(400);
  expect((await request.get("/api/submit")).status()).toBe(405);

  // Text that looks like SQL is treated as plain text.
  const before = (await query<{ n: number }>("SELECT COUNT(*) AS n FROM responses"))[0].n;
  expect((await request.post("/api/submit", { data: { id: "x'; DROP TABLE responses;--", payload } })).status()).toBe(404);
  expect((await query<{ n: number }>("SELECT COUNT(*) AS n FROM responses"))[0].n).toBe(before);
});

test("the answer key never reaches the browser", async ({ request }) => {
  const html = await (await request.get("/")).text();
  expect(html).toContain(items[0].id); // the questions are there
  expect(html).not.toMatch(/\\?"answer\\?"/);

  const scripts = [...new Set([...html.matchAll(/\/_next\/static\/[^"'\\]+\.js/g)].map((m) => m[0]))];
  expect(scripts.length).toBeGreaterThan(0);
  for (const src of scripts) {
    const js = await (await request.get(src)).text();
    expect(js, src).not.toMatch(/answer["']?\s*:\s*["'][ABC]["']/);
  }
  // Sanity check that the pattern above would catch the key if it were present.
  expect(JSON.stringify(itemById[items[0].id])).toMatch(/"answer"/);
});
