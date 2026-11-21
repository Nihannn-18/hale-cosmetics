import { defineConfig, devices } from "@playwright/test";

// The browser journeys: the four main flows of the system, driven in a real browser against a real (throwaway) copy of the
// system. scripts/e2e.sh starts that copy (PostgreSQL, the API and the website on their own ports), runs these, and stops it.
//
// The journeys run one after another (workers: 1): they share one database, and each makes its own uniquely named data.
const SITE = process.env.E2E_SITE_URL ?? "http://localhost:3200";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: SITE,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // The CI machine downloads Playwright's own Chromium. On a developer's Mac, E2E_BROWSER_CHANNEL=chrome uses the Chrome
    // that is already installed, so nothing has to be downloaded (scripts/e2e.sh sets it when Chrome is there).
    channel: process.env.E2E_BROWSER_CHANNEL || undefined,
    // The CI machine has no graphics card, so the 3D scene is drawn in software and holds the page up for a second or two at a time. To
    // see what CI sees on your own machine, run with E2E_BROWSER_ARGS="--disable-gpu --use-angle=swiftshader --enable-unsafe-swiftshader".
    launchOptions: { args: (process.env.E2E_BROWSER_ARGS ?? "").split(" ").filter(Boolean) },
  },
  projects: [
    // Logs the owner in once and keeps the login for the journeys that need the dashboard.
    { name: "setup", testMatch: /auth\.setup\.ts/, use: { ...devices["Desktop Chrome"] } },
    {
      name: "journeys",
      testMatch: /.*\.journey\.ts/,
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } },
    },
  ],
});
