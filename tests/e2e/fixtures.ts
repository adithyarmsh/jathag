// What every journey shares: `test` (fails on a request to an outside site and on an error in the page), the
// made-up reference birth R01, and the few steps used in more than one journey. Words come from the site's own
// text file, so a wording change does not break a journey.
import { expect, test as base, type BrowserContext, type Page } from "@playwright/test";
import en from "../../apps/web/messages/en.json";

export { expect };
export const t = en;

const LOCAL = new Set(["localhost", "127.0.0.1"]);

/** Stops and notes every request that would leave this machine, and notes errors in the page. */
export async function watch(context: BrowserContext, problems: string[]) {
  await context.route(
    (url) => /^https?:$/.test(url.protocol) && !LOCAL.has(url.hostname),
    (route) => {
      problems.push(`outside request: ${route.request().url()}`);
      return route.abort();
    },
  );
  context.on("weberror", (e) => problems.push(`error in the page: ${e.error().message}`));
}

export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ context }, use) => {
      const problems: string[] = [];
      await watch(context, problems);
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export const NAME = "Test chart";

/**
 * Waits until the page's own code has taken over this element. Known bug, found by these tests in 1.0.1.b and
 * reported: what is typed into the birth form before that stays visible in the box but is not used. The
 * journeys therefore start when the page is ready; when the bug is fixed, add a journey that types early.
 */
export async function ready(page: Page, selector: string) {
  await page.waitForFunction((s) => {
    const el = document.querySelector(s);
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactProps"));
  }, selector);
}

/** Fills the birth form with R01 (Chennai, 14 Aug 1992, 6:45 AM; made up) and opens its chart. */
export async function makeChart(page: Page) {
  await page.goto("/");
  await ready(page, ".birth-form input");
  const form = page.locator(".birth-form");
  const box = (name: string) => form.getByRole("textbox", { name, exact: true });
  await box("Name").fill(NAME);
  await box("Day").fill("14");
  await form.getByRole("combobox", { name: "Month" }).fill("08");
  await box("Year").fill("1992");
  await box("Hour").fill("6");
  await box("Minute").fill("45");
  await form.getByRole("radio", { name: "AM", exact: true }).click();
  await form.getByRole("combobox", { name: "Place of birth" }).pressSequentially("Chennai", { delay: 30 });
  await page.getByRole("option", { name: /Chennai.*India/ }).first().click();
  await form.getByRole("button", { name: t.form.submit }).click();
  await expect(page).toHaveURL(/\/chart\?profile=[\w-]+$/);
  await chartReady(page);
}

/** The chart has arrived and its readings are drawn. */
export async function chartReady(page: Page) {
  await expect(page.locator(".chart-layout")).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".reading-toggle").first()).toBeAttached();
}

export async function openSample(page: Page) {
  await page.goto("/chart?sample");
  await chartReady(page);
}

export const dialogs = (page: Page) => page.getByRole("dialog", { includeHidden: true }).filter({ visible: true });

/** The saved charts in this browser, as stored. */
export const savedCharts = (page: Page) =>
  page.evaluate(() => (JSON.parse(localStorage.getItem("profiles") ?? '{"profiles":[]}') as { profiles: { id: string; name: string }[] }).profiles);
