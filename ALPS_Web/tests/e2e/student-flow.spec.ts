// One student takes the whole test in a phone-sized browser, from Start to Results.
// The tests in this file run in order and share one browser page.
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import {
  answerQuestion, bank, button, currentQuestion, fillAboutYou, itemById, items, row, savedSession,
  scoresByConstruct, STORAGE_KEY, totalOf, visibleText, query, type plannedAnswer,
} from "./support";

test.describe.configure({ mode: "serial" });

let context: BrowserContext;
let page: Page;
let sessionId: string;
let firstItem: string; // the item shown as question 1
const pageErrors: string[] = [];
const partAAnswers: Record<string, number> = {};
const expected: Record<string, ReturnType<typeof plannedAnswer> & { position: number; optionOrder: string }> = {};
const MAJOR = 'Data, "Science"'; // a comma and quotes, to check the CSV export later

test.beforeAll(async ({ browser }) => {
  context = await browser.newContext();
  page = await context.newPage();
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  page.on("dialog", (d) => d.accept()); // "Leave site?" when the test reloads the page
});
test.afterAll(() => context.close());

test("home page explains the test, and Start creates a session", async () => {
  await page.goto("/");
  await expect(page.locator("main")).toContainText(`${bank.partA.items.length} short statements`);
  await expect(page.locator("main")).toContainText(`${items.length} multiple-choice`);
  await expect(page.locator(".save-status")).toHaveCount(0);

  await button(page, "Start", true).click();
  await expect(page.locator("#age")).toBeVisible();
  sessionId = (await savedSession(page))!.sessionId;

  const stored = await row(sessionId);
  expect(stored.submitted_at).toBeNull();
  expect(stored.payload).toBeNull();
  expect(stored.item_bank_version).toBe(bank.version);
});

test("About you: required fields, and values survive a reload", async () => {
  const next = button(page, "Continue to Part A");
  await expect(next).toBeDisabled();

  await page.locator("#age").fill("9");
  await expect(page.locator("main")).toContainText("between 15 and 99");

  await fillAboutYou(page, MAJOR);
  await expect(next).toBeEnabled();
  await expect(page.locator(".save-status")).toContainText("saved on this device");

  const saved = (await savedSession(page))!;
  expect(saved.demographics).toMatchObject({ age: "21", gender: "non-binary", aiCourse: false, aiFrequency: 4 });

  await page.reload();
  await expect(page.locator("#age")).toHaveValue("21");
  await expect(page.locator("#major")).toHaveValue(MAJOR);
  await next.click();
});

test("Part A: six statements in a random order, all required", async () => {
  const session = (await savedSession(page))!;
  const names = await page.locator(".scale").evaluateAll((groups) => groups.map((g) => g.querySelector("input")!.name));
  expect(names).toEqual(session.partAOrder);
  expect(names).toHaveLength(6);
  expect(await visibleText(page)).not.toMatch(/Reflective Use|Cautious Use/);

  for (let i = 0; i < 5; i++) {
    partAAnswers[names[i]] = i + 1;
    await page.locator(".likert").nth(i).locator(".scale-pt").nth(i).click();
  }
  await expect(button(page, "Continue", true)).toBeDisabled();

  await page.reload();
  await expect(page.locator("main")).toContainText("5 of 6 answered");

  partAAnswers[names[5]] = 5;
  await page.locator(".likert").nth(5).locator(".scale-pt").nth(4).click();
  await button(page, "Continue", true).click();

  await expect(page.locator("main")).toContainText(`${items.length} questions`);
  await button(page, "Start Part B").click();
});

test("Part B: answer and confidence rules", async () => {
  const { id, order } = await currentQuestion(page, 1);
  firstItem = id;
  const session = (await savedSession(page))!;
  expect(new Set(session.partBOrder).size).toBe(items.length);
  expect(session.partBOrder).not.toEqual(items.map((i) => i.id)); // shuffled
  expect(await visibleText(page)).not.toMatch(/General AI Concepts|ML Foundations|Critical Evaluation|Ethics/);

  const next = button(page, "Next");
  const confidence = page.locator("fieldset.confidence");
  const options = page.locator(".options .option");
  await expect(next).toBeDisabled();
  await expect(button(page, "Previous")).toBeDisabled();
  await expect(confidence).toHaveJSProperty("disabled", true);

  // "I don't know" needs no confidence rating.
  await options.nth(3).click();
  await expect(confidence).toHaveJSProperty("disabled", true);
  await expect(next).toBeEnabled();

  // Changing from "I don't know" to an answer asks for confidence.
  await options.nth(0).click();
  await expect(confidence).toHaveJSProperty("disabled", false);
  await expect(next).toBeDisabled();

  // The browser Back button must not leave the test.
  await page.goBack().catch(() => {});
  await expect(page.locator(".q-count")).toContainText("Question 1");

  // Answer question 1 wrongly on purpose (it is corrected later, to test the change counter).
  const wrong = order.find((k) => k !== itemById[id].answer)!;
  await options.nth(order.indexOf(wrong)).click();
  await page.locator(".confidence .choice").nth(0).click();
  expected[id] = { response: wrong as "A", confidence: 1, correct: 0, position: 1, optionOrder: order.join("") };

  await button(page, "Flag").click();
  await expect(button(page, "Flagged")).toBeVisible();
  await next.click();
});

test("answers are saved in the browser, survive a reload, and work offline", async () => {
  for (let q = 2; q <= 5; q++) {
    const a = await answerQuestion(page, q);
    expected[a.id] = a.expected;
    await button(page, "Next").click();
  }
  await currentQuestion(page, 6);
  const saved = (await savedSession(page))!;
  expect(Object.values(saved.partB).filter((r) => r.response)).toHaveLength(5);
  expect((await row(sessionId)).payload).toBeNull(); // nothing is sent before Submit

  await page.reload();
  await expect(page.locator(".q-count")).toContainText("Question 6");
  await button(page, "Previous").click();
  await expect(page.locator(".options input:checked")).toHaveCount(1);
  await button(page, "Next").click();

  await context.setOffline(true);
  for (let q = 6; q <= 10; q++) {
    const a = await answerQuestion(page, q);
    expected[a.id] = a.expected;
    await button(page, "Next").click();
  }
  await currentQuestion(page, 11);
  await context.setOffline(false);
});

test("question list, changing an answer, and the review screen", async () => {
  for (let q = 11; q <= 39; q++) {
    const a = await answerQuestion(page, q);
    expected[a.id] = a.expected;
    await button(page, "Next").click();
  }
  await currentQuestion(page, 40);

  await button(page, "All questions").click();
  await expect(page.locator(".pal")).toHaveCount(40);
  await expect(page.locator(".pal-done")).toHaveCount(39);
  await expect(page.locator(".pal-flag")).toHaveCount(1);

  // Go back to question 1 and correct it. Changing between options keeps the confidence rating.
  await page.locator(".pal").nth(0).click();
  const { id, order } = await currentQuestion(page, 1);
  const right = itemById[id].answer;
  await page.locator(".options .option").nth(order.indexOf(right)).click();
  await expect(button(page, "Next")).toBeEnabled();
  expected[id] = { ...expected[id], response: right as "A", correct: 1 };

  await button(page, "All questions").click();
  await page.locator(".pal").nth(39).click();
  await expect(button(page, "Review answers")).toBeDisabled();
  const last = await answerQuestion(page, 40);
  expected[last.id] = last.expected;
  await button(page, "Review answers").click();

  await expect(page.locator("main")).toContainText("Review your answers");
  await expect(page.locator("main")).toContainText("You flagged question");
});

test("a failed submit keeps the answers; the retry succeeds and shows the right scores", async () => {
  await button(page, "Submit test").click();
  await expect(page.locator("main")).toContainText("Submit now?");

  await context.setOffline(true);
  await button(page, "Yes, submit").click();
  await expect(page.locator("main")).toContainText("Your answers were not sent");
  expect(Object.keys((await savedSession(page))!.partB)).toHaveLength(40);
  expect((await row(sessionId)).submitted_at).toBeNull();

  await context.setOffline(false);
  await button(page, "Yes, submit").click();
  await expect(page.locator("main")).toContainText("Thank you for taking ALPS");

  const total = totalOf(expected);
  await expect(page.locator(".total-value")).toHaveText(new RegExp(`^${total}\\s*/\\s*${items.length}$`));
  const byConstruct = scoresByConstruct(expected);
  const areas = page.locator(".score-list li");
  await expect(areas).toHaveCount(bank.partB.constructs.length);
  for (const [i, c] of bank.partB.constructs.entries()) {
    await expect(areas.nth(i).locator(".score-name")).toHaveText(c.name);
    await expect(areas.nth(i).locator(".score-val")).toHaveText(`${byConstruct[c.code].score} / ${byConstruct[c.code].max}`);
  }

  // The results page must not show the questions or their options.
  const text = await visibleText(page);
  expect(items.some((i) => text.includes(i.stem) || i.options.some((o) => text.includes(o.text)))).toBe(false);
});

test("the database holds exactly what the student entered", async () => {
  const stored = await row(sessionId);
  const payload = JSON.parse(stored.payload!);
  const scores = JSON.parse(stored.scores!);
  const total = totalOf(expected);

  expect(stored.submitted_at! > stored.started_at).toBe(true);
  expect(stored.total).toBe(total);
  expect(scores).toMatchObject({ total, max: items.length });
  expect(stored.item_bank_version).toBe(bank.version);

  expect(payload.demographics).toEqual({
    age: 21, gender: "non-binary", university: "Test University", major: MAJOR, aiCourse: false, aiFrequency: 4,
  });
  expect(payload.partA).toEqual(partAAnswers);

  expect(Object.keys(payload.partB)).toHaveLength(items.length);
  for (const [id, e] of Object.entries(expected)) {
    expect(payload.partB[id], `item ${id}`).toMatchObject({
      response: e.response, confidence: e.confidence, position: e.position, optionOrder: e.optionOrder,
    });
    expect(typeof payload.partB[id].timeMs).toBe("number");
  }
  // Question 1 was answered "I don't know", then an option, then wrong, then right; flagged; visited twice.
  expect(payload.partB[firstItem]).toMatchObject({ firstResponse: "D", flagged: true });
  expect(payload.partB[firstItem].changes).toBeGreaterThanOrEqual(2);
  expect(payload.partB[firstItem].visits).toBeGreaterThanOrEqual(2);

  expect(payload.timing.totalMs).toBeGreaterThan(0);
  expect(payload.timing.partBMs).toBeGreaterThan(0);
  expect(payload.device.screenW).toBeGreaterThan(0);
  expect(stored.payload).not.toMatch(/email|studentId|"name"/i); // the test stays anonymous
});

test("Finish clears the browser; an old unfinished session is discarded", async () => {
  await button(page, "Finish").click();
  await expect(page.locator("main")).toContainText("multiple-choice");
  expect(await savedSession(page)).toBeNull();

  // Known gap, recorded on purpose: nothing stops the same browser from starting again.
  await button(page, "Start", true).click();
  await expect(page.locator("#age")).toBeVisible();
  const second = (await savedSession(page))!.sessionId;
  expect(second).not.toBe(sessionId);
  expect(await query("SELECT id FROM responses WHERE id = ?", [second])).toHaveLength(1);

  // Pretend the unfinished session was started 13 hours ago.
  await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key)!);
    s.timing.clientStartedAt = Date.now() - 13 * 60 * 60 * 1000;
    localStorage.setItem(key, JSON.stringify(s));
  }, STORAGE_KEY);
  await page.reload();
  await expect(page.locator("main")).toContainText("multiple-choice");
  await expect(button(page, "Start", true)).toBeVisible();
});

test("no JavaScript errors happened in the browser during the run", () => {
  expect(pageErrors).toEqual([]);
});
