// Real-browser tests (step 1.0.1.b, D-314): the journeys in this folder, in the engines of Chrome, Safari and
// Firefox, at phone and desktop size, against a finished build served on this machine. Nothing here reaches
// the live site or any other site (fixtures.ts fails a test that tries). How to run: CLAUDE.md.
import { defineConfig, devices } from "@playwright/test";

const PORT = 4310;
const DESKTOP = { viewport: { width: 1280, height: 800 } };
/** Journeys for one size only are marked @phone or @desktop. */
const phone = { grepInvert: /@desktop/ };
const desktop = { grepInvert: /@phone/ };

export default defineConfig({
  testDir: ".",
  outputDir: "./results",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // No retries: a test that passes only sometimes should be seen, not hidden.
  retries: 0,
  workers: process.env.CI ? 3 : 4,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["github"], ["list"], ["html", { outputFolder: "./report", open: "never" }]] : [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "en-IN",
    timezoneId: "Asia/Kolkata",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `pnpm --filter @jathag/web exec next start -p ${PORT}`,
    url: `http://localhost:${PORT}/robots.txt`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
  projects: [
    { name: "chromium-phone", ...phone, use: { ...devices["Pixel 7"] } },
    { name: "webkit-phone", ...phone, use: { ...devices["iPhone 15"] } },
    // Playwright's Firefox has no phone profile (no `isMobile`): the Pixel's size with touch.
    { name: "firefox-phone", ...phone, use: { browserName: "firefox", viewport: devices["Pixel 7"].viewport, hasTouch: true } },
    { name: "chromium-desktop", ...desktop, use: { ...devices["Desktop Chrome"], ...DESKTOP } },
    { name: "webkit-desktop", ...desktop, use: { ...devices["Desktop Safari"], ...DESKTOP } },
    { name: "firefox-desktop", ...desktop, use: { ...devices["Desktop Firefox"], ...DESKTOP } },
  ],
});
