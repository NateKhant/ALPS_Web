import { defineConfig, devices } from "@playwright/test";
import { ADMIN_PASSWORD, BASE, BROKEN_BASE, BROKEN_DB_URL, BROKEN_LOG_DIR, BROKEN_PORT, DB_FILE, LOG_DIR, PORT } from "./tests/e2e/env";

// Run with `npm run test:e2e` (builds the app first, then starts it on a test port).
export default defineConfig({
  testDir: "tests/e2e",
  // The tests share one database and compare its totals with the admin page, so they run one at a time.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  timeout: 90_000,
  use: {
    baseURL: BASE,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "phone",
      use: {
        ...devices["Pixel 7"],
        // On your own computer the tests use the Chrome that is already installed.
        // CI installs Playwright's own browser instead.
        channel: process.env.CI ? undefined : "chrome",
      },
    },
  ],
  webServer: [
    {
      command: `npx next start -p ${PORT}`,
      url: BASE,
      reuseExistingServer: false,
      env: { DATABASE_URL: `file:${DB_FILE}`, DATABASE_AUTH_TOKEN: "", LOG_DIR, ADMIN_PASSWORD },
    },
    {
      command: `npx next start -p ${BROKEN_PORT}`,
      url: BROKEN_BASE,
      reuseExistingServer: false,
      env: { DATABASE_URL: BROKEN_DB_URL, DATABASE_AUTH_TOKEN: "", LOG_DIR: BROKEN_LOG_DIR, ADMIN_PASSWORD },
    },
  ],
});
