// Making a chart, the phone tabs, the wide page and the cards.
import type { Page } from "@playwright/test";
import { chartReady, dialogs, expect, makeChart, NAME, openSample, savedCharts, t, test } from "./fixtures";

/** R01's running periods (JHora reference data), so this journey keeps passing after October 2027. */
const RUNNING = [
  { until: "2027-10-10", maha: "Jupiter", antar: "Rahu" },
  { until: "2030-10-12", maha: "Saturn", antar: "Saturn" },
];
const running = () => {
  const today = new Date().toISOString().slice(0, 10);
  const now = RUNNING.find((r) => today <= r.until);
  if (!now) throw new Error("Add R01's next periods to RUNNING");
  return now;
};

const SECTIONS = ["chart", "right-now", "dashas", "life-areas", "panchanga", "sade-sati", "transits", "planets"] as const;
/** The pills show a short word ("Now") and are read aloud with the section's full name ("Right now"). */
const names = t.chartPage.contents.items;
const pill = (page: Page, id: (typeof SECTIONS)[number]) => page.locator(".section-bar").getByRole("link", { name: names[id], exact: true });
async function onTab(page: Page, id: (typeof SECTIONS)[number]) {
  for (const s of SECTIONS) {
    if (s === id) await expect(page.locator(`#${s}`)).toBeVisible();
    else await expect(page.locator(`#${s}`)).toBeHidden();
  }
  await expect(pill(page, id)).toHaveAttribute("aria-current", "true");
}

/** Taps a box of the drawn South Indian chart: column and row 0 to 3. */
async function tapBox(page: Page, col: number, row: number) {
  const svg = page.locator(".drawn-chart").filter({ visible: true }).first();
  await svg.scrollIntoViewIfNeeded();
  const box = (await svg.boundingBox())!;
  await svg.click({ position: { x: (box.width * (col + 0.5)) / 4, y: (box.height * (row + 0.5)) / 4 } });
}

test("1. the home form makes a chart, and it is in Saved charts", async ({ page, isMobile, hasTouch }) => {
  await makeChart(page);
  const chart = page.locator("#chart");
  await expect(chart.getByRole("heading", { level: 1 })).toContainText(NAME);
  await expect(chart).toContainText("Leo");
  await expect(chart).toContainText("14 Aug 1992, 6:45 AM");
  if (isMobile || hasTouch) await pill(page, "right-now").click();
  const now = running();
  await expect(page.locator('[data-tier="maha"], .tier-button.tier-1').first()).toContainText(now.maha);
  await expect(page.locator(".tier-button.tier-2").first()).toContainText(now.antar);

  await page.goto("/profiles");
  const card = page.getByRole("list", { name: t.profiles.listLabel }).getByRole("article", { name: NAME });
  await expect(card).toContainText("Chennai");
  expect(await savedCharts(page)).toHaveLength(1);
});

test("2. phone tabs: pills and Next, the address stays, one Back leaves @phone", async ({ page }) => {
  await page.goto("/");
  await openSample(page);
  const address = page.url();
  await onTab(page, "chart");
  for (const id of [...SECTIONS.slice(1), "chart"] as const) {
    await pill(page, id).click();
    await onTab(page, id);
    expect(page.url()).toBe(address);
  }
  for (const id of SECTIONS.slice(1)) {
    await page.locator(".next-tab").filter({ visible: true }).click();
    await onTab(page, id);
    expect(page.url()).toBe(address);
  }
  await expect(page.locator(".next-tab").filter({ visible: true })).toHaveCount(0); // the last tab

  await page.goBack();
  await expect(page).toHaveURL(/:\d+\/$/);
});

test("2. phone tabs: Back closes a house card and stays on the tab @phone", async ({ page }) => {
  await openSample(page);
  const address = page.url();
  await pill(page, "planets").click();
  await page.locator(".table-planet-link").first().click();
  await expect(dialogs(page)).toHaveCount(1);
  await page.goBack();
  await expect(dialogs(page)).toHaveCount(0);
  await onTab(page, "planets");
  expect(page.url()).toBe(address);
});

test("2. phone tabs: a swipe moves to the next and the previous tab @phone", async ({ page, browserName }) => {
  // Only Chromium lets a test send real touches that move; Playwright offers taps alone in the other two.
  test.skip(browserName !== "chromium", "moving touches can be sent in Chromium only");
  await openSample(page);
  const address = page.url();
  const cdp = await page.context().newCDPSession(page);
  const swipe = async (from: number, to: number) => {
    const y = 420;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from, y }] });
    for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from + ((to - from) * i) / 8, y }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  await swipe(330, 70);
  await onTab(page, "right-now");
  await expect(page.locator("[data-tab-swipe]")).not.toHaveAttribute("data-swiping");
  await swipe(70, 330);
  await onTab(page, "chart");
  expect(page.url()).toBe(address);
});

test("3. wide page: contents panel, second chart, South | North @desktop", async ({ page }) => {
  await openSample(page);
  // every section is on the page at once
  for (const s of SECTIONS) await expect(page.locator(`#${s}`)).toBeAttached();
  await page.getByRole("button", { name: t.chartPage.contents.button, exact: true }).filter({ visible: true }).click();
  await page.getByRole("navigation", { name: t.chartPage.contents.label }).getByRole("link", { name: t.chartPage.contents.items.transits }).click();
  await expect(page).toHaveURL(/\/chart\?sample#transits$/);
  await expect(page.locator("#transits").getByRole("heading").first()).toBeInViewport();

  const second = page.getByRole("combobox", { name: /Second chart/ });
  const drawn = page.locator(".drawn-chart").filter({ visible: true });
  await expect(drawn).toHaveCount(2);
  await expect(drawn.nth(1)).toHaveAccessibleName(/Navamsa/);
  await second.selectOption("d10");
  await expect(drawn.nth(0)).toHaveAccessibleName(/Rasi/);
  await expect(drawn.nth(1)).toHaveAccessibleName(/Dasamsa/);

  await page.locator("#chart").getByRole("radio", { name: /^North/ }).filter({ visible: true }).click();
  await expect(drawn.nth(0)).toHaveAccessibleName(/North Indian/);
  await expect(drawn.nth(1)).toHaveAccessibleName(/North Indian/);
  await page.reload();
  await chartReady(page);
  await expect(drawn.nth(0)).toHaveAccessibleName(/North Indian/); // remembered
});

test("4. cards: tap a box, open a period on top, Esc closes one at a time", async ({ page }) => {
  await openSample(page);
  // third box of the top row: Taurus, the 10th house from Leo
  await tapBox(page, 2, 0);
  await expect(dialogs(page)).toHaveCount(1);
  await expect(dialogs(page)).toHaveAccessibleName(/10th house, Taurus/);
  await page.keyboard.press("Escape");
  await expect(dialogs(page)).toHaveCount(0);
  await expect(page.locator('.chart-box-key[data-house="10"]').first()).toBeFocused(); // back to its box

  // by keyboard: the hidden button of the 1st house, which gets the focus back at the end
  const house = page.locator(".chart-box-key").first();
  await house.focus();
  await page.keyboard.press("Enter");
  await expect(dialogs(page)).toHaveCount(1);
  await dialogs(page).locator("[data-area-periods] button[data-period]").first().click();
  await expect(dialogs(page)).toHaveCount(2);
  await expect(page.locator("[data-period-card]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialogs(page)).toHaveCount(1);
  await expect(page.locator("[data-period-card]")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialogs(page)).toHaveCount(0);
  await expect(house).toBeFocused();
});
