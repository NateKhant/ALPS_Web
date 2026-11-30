// What the student sees when the browser cannot save progress (private mode, storage blocked or full).
import { expect, test } from "@playwright/test";
import { button } from "./support";

test("a warning replaces the 'saved' line when the browser refuses to store anything", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error("storage blocked");
    };
  });
  await page.goto("/");
  await button(page, "Start", true).click();
  await expect(page.locator("#age")).toBeVisible();
  await expect(page.locator(".save-status")).toContainText("can't be saved on this device");
  // The test itself still works.
  await page.locator("#age").fill("30");
  await expect(page.locator("#age")).toHaveValue("30");
});
