// Settings, Saved charts, About, odd addresses and the accessibility check.
import AxeBuilder from "@axe-core/playwright";
import { chartReady, dialogs, expect, makeChart, NAME, openSample, ready, savedCharts, t, test } from "./fixtures";

const set = t.settingsPage;

test("7. settings: dark stays, 24-hour times, the dasha year's notice, Reset", async ({ page }) => {
  await page.goto("/settings");
  await ready(page, "[data-advanced-row]");
  await page.getByRole("radio", { name: "Dark", exact: true }).click();
  await page.getByRole("radio", { name: set.timeFormat.h24 }).click();
  await page.reload();
  await ready(page, "[data-advanced-row]");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("radio", { name: "Dark", exact: true })).toBeChecked();

  await page.getByRole("button", { name: set.advanced.button }).click();
  await page.getByRole("radio", { name: set.dashaYear.choices["360"] }).check();

  await openSample(page);
  await expect(page.locator("#chart")).toContainText("06:45");
  await expect(page.locator("#chart")).not.toContainText("6:45 AM");
  await expect(page.getByText(t.chartPage.notDefault.label)).toBeVisible();

  await page.goto("/settings");
  await ready(page, "[data-reset-button]");
  await page.getByRole("button", { name: set.reset.button }).click();
  await page.locator("[data-reset-confirm]").click();
  await expect(page.locator('input[type="radio"][value="365.25"]')).toBeChecked();
  await expect(html).toHaveAttribute("data-theme", "dark");

  await openSample(page);
  await expect(page.getByText(t.chartPage.notDefault.label)).toHaveCount(0);
  await expect(page.locator("#chart")).toContainText("06:45"); // Reset keeps the time format too
});

test("8. saved charts: Edit details keeps the chart, Delete asks first", async ({ page }) => {
  await makeChart(page);
  const [before] = await savedCharts(page);
  await page.getByRole("button", { name: t.chartPage.details.edit }).filter({ visible: true }).click();
  const popup = dialogs(page);
  await popup.getByRole("textbox", { name: "Minute", exact: true }).fill("50");
  await popup.getByRole("button", { name: "Update chart" }).click();
  await expect(popup).toHaveCount(0);
  await chartReady(page);
  await expect(page.locator("#chart")).toContainText("6:50 AM");
  expect((await savedCharts(page)).map((p) => p.id)).toEqual([before!.id]);
  expect(page.url()).toContain(`profile=${before!.id}`);

  await page.goto("/profiles");
  const del = page.getByRole("button", { name: `Delete ${NAME}` });
  await del.click();
  const check = page.getByRole("alertdialog");
  await expect(check).toContainText(`Delete ${NAME}`);
  await check.getByRole("button", { name: t.profiles.confirm.keep }).click();
  await expect(check).toHaveCount(0);
  expect(await savedCharts(page)).toHaveLength(1);
  await del.click();
  await check.getByRole("button", { name: t.profiles.confirm.delete, exact: true }).click();
  await expect(page.getByRole("heading", { name: t.profiles.empty.heading })).toBeVisible();
  expect(await savedCharts(page)).toHaveLength(0);
});

test("9. About: an FAQ answer opens; the full privacy policy opens and Back closes it", async ({ page }) => {
  await page.goto("/about");
  await ready(page, ".faq-button");
  const question = page.locator(".faq-button").first();
  const answer = page.locator(`[id="${await question.getAttribute("aria-controls")}"]`);
  await expect(answer).toBeHidden();
  await question.click();
  await expect(question).toHaveAttribute("aria-expanded", "true");
  await expect(answer).toBeVisible();

  await page.getByRole("button", { name: /^Read the full privacy policy/ }).click();
  const policy = page.locator('[data-legal-card="privacy"]');
  await expect(policy).toBeVisible();
  await page.goBack();
  await expect(policy).toHaveCount(0);
  await expect(page).toHaveURL(/\/about$/);

  await page.goto("/privacy");
  await expect(policy).toBeVisible();
});

test("10. odd addresses: the 404 page, old planet links, the switched-off range", async ({ page, request }) => {
  const missing = await page.goto("/no-such-page");
  expect(missing!.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  const planet = await request.get("/planet/anything", { maxRedirects: 0 });
  expect(planet.status()).toBe(308);
  expect(new URL(planet.headers()["location"]!, "http://localhost").pathname).toBe("/");
  await page.goto("/planet/anything");
  await expect(page).toHaveURL(/:\d+\/$/);

  expect((await request.get("/api/chart/range")).status()).toBe(404);
  expect((await request.post("/api/chart/range", { data: {} })).status()).toBe(404);
});

/** Findings known and waiting for approved words or designs (notes/1.0.1-audit.md, section 7). Nothing else may
 *  be added without the Project's yes. */
const ALLOWED: { rule: string; page: string }[] = [
  // Row 1: the spoken names of period rows, life-area tiles and the sign strip differ from the visible text
  // (approved words; new ones after launch, D-315).
  { rule: "label-content-name-mismatch", page: "/chart?sample" },
];

for (const theme of ["light", "dark"] as const)
  for (const path of ["/", "/chart?sample", "/about", "/settings"])
    test(`11. accessibility check: ${path}, ${theme}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" }); // no half-faded text while it looks
      await page.addInitScript((x) => localStorage.setItem("theme", x), theme);
      await page.goto(path);
      if (path.startsWith("/chart")) await chartReady(page);
      else await page.waitForLoadState("load");
      const { violations } = await new AxeBuilder({ page }).analyze();
      const found = violations
        .filter((v) => !ALLOWED.some((a) => a.rule === v.id && a.page === path))
        .map((v) => `${v.impact} ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 5).join(" | ")}`);
      expect(found).toEqual([]);
    });
